/** Preferencias y favoritas, guardadas en el dispositivo (localStorage). */
const CLAVE_PREFS = 'zetago.prefs';
const CLAVE_FAVS = 'zetago.favoritas';
const VERSION = 2;

export const PREFS_POR_DEFECTO = {
  version: VERSION,
  combustible: 'g95',
  radio: 5,
  orden: 'precio',
  soloAbiertas: false,
  solo24h: false,
  soloFavoritas: false,
  marca: '',
  litros: 40,
  consumo: 6.5,
  tema: 'oscuro',
  ubicacion: null, // { lat, lon, texto, origen: 'gps' | 'manual' }
};

function leer(clave, defecto) {
  try {
    const v = JSON.parse(localStorage.getItem(clave));
    return v ?? defecto;
  } catch {
    return defecto;
  }
}

function escribir(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* modo privado o lleno */ }
}

export function cargarPrefs() {
  const guardadas = leer(CLAVE_PREFS, {});
  // Versiones antiguas: se descartan (el tema por defecto cambió a oscuro)
  if (guardadas.version !== VERSION) return { ...PREFS_POR_DEFECTO };
  return { ...PREFS_POR_DEFECTO, ...guardadas };
}

export function guardarPrefs(prefs) {
  escribir(CLAVE_PREFS, { ...prefs, version: VERSION });
}

export function cargarFavoritas() {
  const lista = leer(CLAVE_FAVS, []);
  return new Set(Array.isArray(lista) ? lista : []);
}

export function guardarFavoritas(set) {
  escribir(CLAVE_FAVS, [...set]);
}
