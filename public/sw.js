/**
 * Service worker de zetago.
 *
 * - "App shell" (HTML, CSS, JS, iconos, Leaflet): red primero y copia en caché para abrir sin conexión.
 * - /api/gasolineras: red primero; si no hay conexión, se sirve la última respuesta guardada
 *   marcada con la cabecera X-Zetago-Offline para que la app avise al usuario.
 * - Teselas del mapa y otras peticiones externas: siempre a la red (no se cachean).
 */
const VERSION = 'zetago-v6';
const ESPERA_RED_MS = 2500; // con mala cobertura, pasado este tiempo se usa la copia guardada
const CACHE_APP = `${VERSION}-app`;
const CACHE_API = `${VERSION}-api`;

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/styles.css',
  '/js/app.js',
  '/js/api.js',
  '/js/almacen.js',
  '/js/formato.js',
  '/js/ubicacion.js',
  '/js/lista.js',
  '/js/mapa.js',
  '/js/ficha.js',
  '/js/filtros.js',
  '/js/hoja.js',
  '/js/iconos.js',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/vendor/leaflet/leaflet.css',
  '/vendor/leaflet/leaflet.js',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE_APP).then((c) => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  // Borra cachés de versiones anteriores
  ev.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname === '/api/gasolineras') {
    ev.respondWith(redPrimeroApi(ev.request));
  } else if (url.pathname.startsWith('/api/')) {
    return; // el resto de la API, siempre a la red
  } else {
    ev.respondWith(redPrimeroApp(ev.request));
  }
});

/** Red primero; guarda la respuesta. Sin red, devuelve la última guardada para ese combustible. */
async function redPrimeroApi(peticion) {
  const cache = await caches.open(CACHE_API);
  // Una entrada por combustible (la posición cambia mucho; guardar todas llenaría la caché)
  const combustible = new URL(peticion.url).searchParams.get('combustible') || 'g95';
  const clave = `/api/gasolineras?combustible=${combustible}`;
  try {
    const res = await fetch(peticion);
    if (res.ok) await cache.put(clave, res.clone());
    return res;
  } catch {
    const guardada = await cache.match(clave);
    if (!guardada) {
      return new Response(
        JSON.stringify({ error: 'SIN_CONEXION', mensaje: 'Sin conexión y sin datos guardados en este dispositivo.' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const cabeceras = new Headers(guardada.headers);
    cabeceras.set('X-Zetago-Offline', '1');
    return new Response(await guardada.blob(), { status: 200, headers: cabeceras });
  }
}

/**
 * Red primero (así las actualizaciones de la app llegan siempre) y se guarda copia.
 * Si la red falla o tarda más de ESPERA_RED_MS (cobertura mala en el coche), se sirve la copia
 * para que la app abra al momento. Las navegaciones sin copia devuelven index.html.
 */
async function redPrimeroApp(peticion) {
  const cache = await caches.open(CACHE_APP);
  const desdeRed = fetch(peticion).then((res) => {
    if (res.ok) cache.put(peticion, res.clone());
    return res;
  });
  const copia = (await cache.match(peticion, { ignoreSearch: true }))
    || (peticion.mode === 'navigate' ? await cache.match('/index.html') : undefined);
  if (!copia) return desdeRed;
  const plazo = new Promise((resolver) => setTimeout(() => resolver(copia), ESPERA_RED_MS));
  return Promise.race([desdeRed, plazo]).catch(() => copia);
}
