/**
 * zetago — punto de entrada del frontend.
 * Coordina el estado (preferencias, datos, selección) con el mapa, la lista, la ficha y los diálogos.
 */
import { obtenerGasolineras } from './api.js';
import { cargarPrefs, guardarPrefs, cargarFavoritas, guardarFavoritas, PREFS_POR_DEFECTO } from './almacen.js';
import { esc, precioL, precioEuros, dinero, fechaHora, distanciaKm, costeReal, colorPrecio } from './formato.js';
import { icono, pintarIconosFijos } from './iconos.js';
import { crearHoja } from './hoja.js';
import { crearMapa } from './mapa.js';
import { pintarLista, HTML_ESQUELETO, htmlEstado } from './lista.js';
import { pintarFicha } from './ficha.js';
import { iniciarFiltros } from './filtros.js';
import { obtenerGps, iniciarDialogoUbicacion } from './ubicacion.js';

const CENTRO = { lat: 41.6563, lon: -0.8787, texto: 'Zaragoza (centro)', origen: 'centro' };
const RADIOS = [2, 5, 10, 20];
const MAX_DISTANCIA_PROVINCIA_KM = 100;
const REFRESCO_AL_VOLVER_MS = 10 * 60 * 1000;

const COMBUSTIBLES = [
  { id: 'g95', corto: '95', tipo: 'Gasolina' },
  { id: 'g98', corto: '98', tipo: 'Gasolina' },
  { id: 'diesel', corto: 'Diésel', tipo: 'Gasóleo A' },
  { id: 'dieselPremium', corto: 'Diésel+', tipo: 'Premium' },
];

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- estado
let prefs = cargarPrefs();
let favoritas = cargarFavoritas();
let datos = null;          // última respuesta de /api/gasolineras
let visibles = [];         // gasolineras tras filtros y orden: [{ g, nivel, oro, mejor, total, dif }]
let seleccion = null;      // id de la gasolinera abierta en la ficha
let numeroPeticion = 0;
let ultimaCarga = 0;

const ubicacion = () => prefs.ubicacion || CENTRO;
const nombreCombustible = (id) => COMBUSTIBLES.find((c) => c.id === id);

function guardar(cambios) {
  prefs = { ...prefs, ...cambios };
  guardarPrefs(prefs);
}

// ---------------------------------------------------------------- avisos
function aviso(id, texto, { tipo = '', nombreIcono = 'aviso', cerrable = true } = {}) {
  quitarAviso(id);
  const el = document.createElement('div');
  el.className = `aviso ${tipo}`.trim();
  el.dataset.id = id;
  el.innerHTML = `${icono(nombreIcono)}<p>${texto}</p>${cerrable ? `<button type="button" aria-label="Cerrar aviso">${icono('cerrar', { tam: 18 })}</button>` : ''}`;
  el.querySelector('button')?.addEventListener('click', () => el.remove());
  $('avisos').append(el);
}
const quitarAviso = (id) => $('avisos').querySelector(`[data-id="${id}"]`)?.remove();

// ---------------------------------------------------------------- tema
function aplicarTema() {
  const claro = prefs.tema === 'claro';
  document.documentElement.dataset.tema = claro ? 'claro' : 'oscuro';
  document.querySelector('meta[name="theme-color"]').content = claro ? '#ffffff' : '#0b0c0e';
  mapa.ponerTema(prefs.tema);
}

// ---------------------------------------------------------------- piezas
pintarIconosFijos();

const mapa = crearMapa({
  elemento: $('mapa'),
  centro: ubicacion(),
  alSeleccionar: (id) => abrirFicha(id),
});

const hoja = crearHoja({
  hoja: $('hoja'),
  arrastres: [$('hoja-asa'), $('hoja-cabecera')],
  scroll: $('hoja-scroll'),
  alCambiar: (pos) => {
    $('btn-localizar').classList.toggle('oculto', pos === 'completa');
    $('btn-expandir').setAttribute('aria-expanded', String(pos !== 'asomada'));
  },
});

const filtros = iniciarFiltros({
  dialogo: $('dialogo-filtros'),
  abrir: $('btn-filtros'),
  radios: RADIOS,
  obtenerPrefs: () => prefs,
  alAplicar: (cambios) => {
    const temaCambia = cambios.tema !== prefs.tema;
    const radioCambia = cambios.radio !== prefs.radio;
    guardar(cambios);
    if (temaCambia) aplicarTema();
    if (radioCambia) { mapa.ubicar(ubicacion().lat, ubicacion().lon, prefs.radio); cargar(); } else pintar();
  },
  alRestablecer: () => {
    const { radio, soloAbiertas, solo24h, soloFavoritas, marca } = PREFS_POR_DEFECTO;
    const radioCambia = radio !== prefs.radio;
    guardar({ radio, soloAbiertas, solo24h, soloFavoritas, marca });
    if (radioCambia) { mapa.ubicar(ubicacion().lat, ubicacion().lon, prefs.radio); cargar(); } else pintar();
  },
});

iniciarDialogoUbicacion({
  dialogo: $('dialogo-ubicacion'),
  abrir: $('btn-ubicacion'),
  alElegir: (u) => fijarUbicacion(u),
  alPedirGps: () => usarGps({ avisarSiFalla: true }),
});

// ---------------------------------------------------------------- ubicación
function fijarUbicacion(u, { guardarla = true } = {}) {
  if (guardarla) guardar({ ubicacion: u });
  $('ubicacion-texto').textContent = u.texto;
  $('btn-localizar').classList.toggle('activo', u.origen === 'gps');
  mapa.ubicar(u.lat, u.lon, prefs.radio);
  cerrarFicha();
  cargar();
}

/** Intenta usar el GPS. Devuelve true si se aplicó. */
async function usarGps({ avisarSiFalla = false } = {}) {
  try {
    const { lat, lon } = await obtenerGps();
    quitarAviso('gps');
    if (distanciaKm(lat, lon, CENTRO.lat, CENTRO.lon) > MAX_DISTANCIA_PROVINCIA_KM) {
      aviso('gps', 'Parece que estás fuera de la provincia de Zaragoza. Se usa el centro de Zaragoza; puedes escribir otra dirección.', { nombreIcono: 'pin' });
      if (prefs.ubicacion?.origen === 'gps') guardar({ ubicacion: null });
      fijarUbicacion({ ...CENTRO }, { guardarla: false });
      return false;
    }
    const previa = prefs.ubicacion;
    const igual = previa?.origen === 'gps' && distanciaKm(previa.lat, previa.lon, lat, lon) < 0.1;
    if (!igual) fijarUbicacion({ lat, lon, texto: 'Mi ubicación', origen: 'gps' });
    else { $('ubicacion-texto').textContent = previa.texto; $('btn-localizar').classList.add('activo'); }
    return true;
  } catch (err) {
    if (avisarSiFalla || !prefs.ubicacion) {
      const texto = err.codigo === 'DENEGADO'
        ? 'No has dado permiso de ubicación. Se usa el centro de Zaragoza; escribe una dirección o barrio para buscar cerca de ti.'
        : 'No se pudo obtener tu ubicación. Se usa el centro de Zaragoza; escribe una dirección o barrio.';
      aviso('gps', texto, { nombreIcono: 'pin' });
    }
    return false;
  }
}

$('btn-localizar').addEventListener('click', () => usarGps({ avisarSiFalla: true }));

// ---------------------------------------------------------------- combustibles y orden
function pintarCombustibles() {
  const cont = $('lista-combustibles');
  cont.innerHTML = COMBUSTIBLES.map((c) => `<button type="button" class="combustible" role="radio" data-id="${c.id}" aria-checked="${c.id === prefs.combustible}" aria-label="${esc(c.corto)} ${esc(c.tipo)}"><span class="combustible-corto">${esc(c.corto)}</span><span class="combustible-tipo">${esc(c.tipo)}</span></button>`).join('');
}
$('lista-combustibles').addEventListener('click', (ev) => {
  const b = ev.target.closest('.combustible');
  if (!b || b.dataset.id === prefs.combustible) return;
  guardar({ combustible: b.dataset.id, marca: '' });
  pintarCombustibles();
  cerrarFicha();
  cargar();
});

function pintarOrden() {
  document.querySelectorAll('.orden button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.orden === prefs.orden)));
}
document.querySelector('.orden').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-orden]');
  if (!b) return;
  guardar({ orden: b.dataset.orden });
  pintarOrden();
  pintar();
  $('hoja-scroll').scrollTop = 0;
});

// ---------------------------------------------------------------- datos
async function cargar() {
  const mia = ++numeroPeticion;
  const u = ubicacion();
  if (!datos || datos.combustible.id !== prefs.combustible) {
    $('estado-lista').innerHTML = HTML_ESQUELETO;
    $('lista').innerHTML = '';
    $('titulo-resultados').textContent = 'Cargando precios…';
    $('resumen-texto').textContent = '';
  }
  try {
    const d = await obtenerGasolineras({ combustible: prefs.combustible, lat: u.lat, lon: u.lon, radio: prefs.radio });
    if (mia !== numeroPeticion) return;
    datos = d;
    ultimaCarga = Date.now();
    quitarAviso('error');
    avisosDeDatos(d);
    filtros.ponerMarcas(d.marcas, prefs.marca);
    if (prefs.marca && !d.marcas.includes(prefs.marca)) guardar({ marca: '' });
    pintar();
  } catch (err) {
    if (mia !== numeroPeticion) return;
    datos = null;
    visibles = [];
    mapa.poner([], null);
    $('lista').innerHTML = '';
    $('titulo-resultados').textContent = 'Sin datos';
    $('resumen-texto').textContent = '';
    $('estado-lista').innerHTML = htmlEstado(
      err.codigo === 'SIN_CONEXION' ? 'sinconexion' : 'aviso',
      esc(err.codigo === 'SIN_CONEXION'
        ? 'Sin conexión y sin precios guardados en este dispositivo.'
        : err.message),
      [{ accion: 'reintentar', texto: 'Reintentar' }]
    );
  }
}

function avisosDeDatos(d) {
  quitarAviso('offline'); quitarAviso('copia'); quitarAviso('demo');
  if (d.demo) aviso('demo', '<strong>Modo demostración:</strong> gasolineras y precios inventados.', { tipo: 'demo', cerrable: false });
  if (d.offline) {
    aviso('offline', `Sin conexión. Mostrando los últimos precios guardados (${fechaHora(d.fechaMiteco)}).`, { nombreIcono: 'sinconexion' });
  } else if (d.desdeCopia) {
    aviso('copia', `El Ministerio no responde ahora. Precios de ${fechaHora(d.fechaMiteco)}.`, { tipo: 'error' });
  }
}

// ---------------------------------------------------------------- pintar
function filtrar(lista) {
  return lista.filter((g) => {
    if (prefs.soloAbiertas && !(g.h24 || g.abierta === true)) return false;
    if (prefs.solo24h && !g.h24) return false;
    if (prefs.soloFavoritas && !favoritas.has(g.id)) return false;
    if (prefs.marca && g.marca !== prefs.marca) return false;
    return true;
  });
}

function pintar() {
  if (!datos) return;
  const u = ubicacion();

  // La distancia se recalcula aquí: vale también con datos guardados desde otra posición
  const todas = datos.gasolineras
    .map((g) => ({ ...g, distancia: distanciaKm(u.lat, u.lon, g.lat, g.lon) }))
    .filter((g) => g.distancia <= prefs.radio);
  const lista = filtrar(todas);

  const precios = lista.map((g) => g.precio);
  const minimo = Math.min(...precios);
  const maximo = Math.max(...precios);
  const media = datos.estadisticas.media;

  const porPrecio = [...lista].sort((a, b) => a.precio - b.precio || a.distancia - b.distancia);
  const idOro = porPrecio[0]?.id;
  const rango = new Map(porPrecio.map((g, i) => [g.id, i]));
  // El color se reparte por posición en el ranking de precios (no por valor), para que una
  // gasolinera muy barata o muy cara no deje a todas las demás del mismo color
  const primera = new Map();
  porPrecio.forEach((g, i) => { if (!primera.has(g.precio)) primera.set(g.precio, i); });
  const posicionColor = (precio) => (porPrecio.length > 1 ? primera.get(precio) / (porPrecio.length - 1) : 0);
  const total = (g) => costeReal(g.precio, g.distancia, prefs.litros, prefs.consumo).total;

  const ordenadas = prefs.orden === 'distancia'
    ? [...lista].sort((a, b) => a.distancia - b.distancia || a.precio - b.precio)
    : prefs.orden === 'mejor'
      ? [...lista].sort((a, b) => total(a) - total(b))
      : porPrecio;

  visibles = ordenadas.map((g, i) => ({
    g,
    color: colorPrecio(posicionColor(g.precio), prefs.tema, g.id === idOro),
    oro: g.id === idOro,
    mejor: prefs.orden === 'mejor' && i === 0,
    total: prefs.orden === 'mejor' ? total(g) : null,
    dif: media ? g.precio - media : null,
  }));

  // Cabecera y resumen
  const nombre = nombreCombustible(prefs.combustible);
  const etiquetaComb = datos.combustible.nombre;
  $('titulo-resultados').textContent = lista.length
    ? `${lista.length} ${lista.length === 1 ? 'gasolinera' : 'gasolineras'} en ${prefs.radio} km`
    : 'Sin resultados';
  $('resumen-texto').innerHTML = lista.length
    ? `${esc(etiquetaComb)} · desde <strong>${precioEuros(minimo)}</strong> · media <strong>${media ? precioEuros(media) : '—'}</strong>`
    : esc(etiquetaComb);
  $('pie-fuente').textContent = datos.fuente || 'Datos: MITECO';
  $('pie-fecha').textContent = `Actualizado ${fechaHora(datos.fechaMiteco)}`;

  // Explicación de «Mejor opción»
  const expl = $('explicacion-mejor');
  expl.hidden = prefs.orden !== 'mejor';
  if (!expl.hidden) {
    expl.innerHTML = `Coste de echar ${prefs.litros} L incluyendo ir y volver (${String(prefs.consumo).replace('.', ',')} L/100 km). <button type="button" data-accion="ajustes">Cambiar</button>`;
  }

  // Lista o estado vacío
  if (!lista.length) {
    $('lista').innerHTML = '';
    const hayFiltros = contarFiltros() > (prefs.radio !== PREFS_POR_DEFECTO.radio ? 1 : 0);
    const botones = [];
    if (RADIOS.some((r) => r > prefs.radio)) botones.push({ accion: 'ampliar', texto: 'Ampliar el radio' });
    if (hayFiltros) botones.push({ accion: 'quitar', texto: 'Quitar filtros' });
    $('estado-lista').innerHTML = htmlEstado('surtidor', `No hay gasolineras con ${esc(etiquetaComb)} dentro de ${prefs.radio} km con estos filtros.`, botones);
  } else {
    $('estado-lista').innerHTML = '';
    pintarLista($('lista'), visibles, { orden: prefs.orden, alElegir: abrirFicha, favoritas });
  }

  // Mapa
  mapa.poner(
    visibles.map((v) => ({ g: v.g, rango: rango.get(v.g.id), color: v.color, oro: v.oro })),
    seleccion
  );

  // Contador de filtros activos
  const n = contarFiltros();
  $('contador-filtros').hidden = n === 0;
  $('contador-filtros').textContent = String(n);

  if (seleccion) {
    if (visibles.some((v) => v.g.id === seleccion)) refrescarFicha();
    else cerrarFicha();
  }
}

function contarFiltros() {
  return [
    prefs.radio !== PREFS_POR_DEFECTO.radio, prefs.soloAbiertas, prefs.solo24h, prefs.soloFavoritas, Boolean(prefs.marca),
  ].filter(Boolean).length;
}

// Botones dentro de los estados vacíos y de la explicación
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-accion]');
  if (!b) return;
  switch (b.dataset.accion) {
    case 'reintentar': cargar(); break;
    case 'ampliar': {
      const siguiente = RADIOS.find((r) => r > prefs.radio);
      if (siguiente) { guardar({ radio: siguiente }); mapa.ubicar(ubicacion().lat, ubicacion().lon, siguiente); cargar(); }
      break;
    }
    case 'quitar':
      guardar({ soloAbiertas: false, solo24h: false, soloFavoritas: false, marca: '' });
      pintar();
      break;
    case 'ajustes': $('btn-filtros').click(); break;
    default:
  }
});

// ---------------------------------------------------------------- ficha
function refrescarFicha() {
  const v = visibles.find((x) => x.g.id === seleccion);
  if (!v) return;
  pintarFicha($('vista-detalle'), {
    g: v.g,
    color: v.color,
    combustible: datos.combustible.nombre,
    media: datos.estadisticas.media,
    prefs,
    favorita: favoritas.has(v.g.id),
    alVolver: cerrarFicha,
    alFavorita: () => {
      if (favoritas.has(v.g.id)) favoritas.delete(v.g.id); else favoritas.add(v.g.id);
      guardarFavoritas(favoritas);
      if (prefs.soloFavoritas) { pintar(); return; }
      refrescarFicha();
      pintarLista($('lista'), visibles, { orden: prefs.orden, alElegir: abrirFicha, favoritas });
    },
  });
}

function abrirFicha(id) {
  if (!visibles.some((x) => x.g.id === id)) return;
  seleccion = id;
  $('vista-resultados').hidden = true;
  $('vista-detalle').hidden = false;
  if (hoja.posicion() === 'asomada') hoja.poner('media');
  refrescarFicha();
  mapa.seleccionar(id);
}

function cerrarFicha() {
  if (!seleccion) return;
  const id = seleccion;
  seleccion = null;
  $('vista-detalle').hidden = true;
  $('vista-resultados').hidden = false;
  mapa.seleccionar(null, { centrar: false });
  $('lista').querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: false });
}

// ---------------------------------------------------------------- arranque
function ajustarBarra() {
  document.documentElement.style.setProperty('--barra-h', `${document.querySelector('.barra').offsetHeight}px`);
}
new ResizeObserver(ajustarBarra).observe(document.querySelector('.barra'));
ajustarBarra();

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - ultimaCarga > REFRESCO_AL_VOLVER_MS) cargar();
});
window.addEventListener('online', () => cargar());

pintarCombustibles();
pintarOrden();
aplicarTema();
{
  const u = ubicacion();
  $('ubicacion-texto').textContent = u.texto;
  $('btn-localizar').classList.toggle('activo', u.origen === 'gps');
  mapa.ubicar(u.lat, u.lon, prefs.radio);
  cargar();
  // Una ubicación escrita a mano se respeta; si no, se intenta el GPS para afinar
  if (u.origen !== 'manual') usarGps();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
