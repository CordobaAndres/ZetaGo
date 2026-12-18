/**
 * Búsqueda de direcciones, calles, barrios y municipios de la provincia de Zaragoza.
 *
 * 1. Photon (photon.komoot.io, datos de OpenStreetMap): pensado para buscar mientras se
 *    escribe; encuentra palabras a medias ("madre vedr") y abreviaturas ("pº independencia").
 * 2. Nominatim (OpenStreetMap) como respaldo si Photon falla.
 *
 * Las peticiones pasan por el servidor (no desde el móvil) con caché y un ritmo máximo,
 * como piden las políticas de uso de ambos servicios.
 */
const config = require('../config');

const PHOTON_URL = 'https://photon.komoot.io/api/';
const PROVINCIA = 'Zaragoza';
const cacheBusquedas = new Map(); // consulta normalizada → resultados
const MAX_CACHE = 500;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Cola que garantiza un tiempo mínimo entre peticiones a un mismo servicio. */
function crearCola(intervaloMs) {
  let ultima = 0;
  let cola = Promise.resolve();
  return (tarea) => {
    const siguiente = cola.then(async () => {
      const espera = ultima + intervaloMs - Date.now();
      if (espera > 0) await esperar(espera);
      ultima = Date.now();
      return tarea();
    });
    cola = siguiente.catch(() => {});
    return siguiente;
  };
}
const colaPhoton = crearCola(250);
const colaNominatim = crearCola(1100); // Nominatim: máximo 1 petición por segundo

async function pedirJson(url, cabeceras = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': config.NOMINATIM_UA, Accept: 'application/json', ...cabeceras },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} respondió ${res.status}`);
  return res.json();
}

/** Busca con Photon y convierte cada resultado a { nombre, detalle, lat, lon }. */
async function buscarPhoton(consulta) {
  const params = new URLSearchParams({
    q: consulta,
    limit: '15',            // se piden más porque luego se filtran los de otras provincias
    lat: String(config.CENTRO_ZARAGOZA.lat), // prioriza lo cercano a Zaragoza
    lon: String(config.CENTRO_ZARAGOZA.lon),
    location_bias_scale: '0.5',
  });
  const datos = await colaPhoton(() => pedirJson(`${PHOTON_URL}?${params}`));
  return (datos.features || [])
    .filter((f) => f.properties.county === PROVINCIA || f.properties.city === PROVINCIA)
    .map(({ properties: p, geometry }) => {
      // Nombre principal: dirección con número, nombre del lugar o de la calle
      let nombre = p.name;
      if (p.housenumber && p.street) {
        nombre = p.name && p.name !== p.street ? p.name : `${p.street}, ${p.housenumber}`;
      }
      nombre = nombre || p.street || p.city;
      const zona = p.district || p.locality;
      const lugar = p.type === 'city' ? 'Municipio' : p.city || p.county;
      const detalle = [p.name && p.street && p.housenumber && p.name !== p.street ? `${p.street}, ${p.housenumber}` : null, zona, lugar]
        .filter((x, i, a) => x && x !== nombre && a.indexOf(x) === i)
        .join(', ');
      return { nombre, detalle, lat: geometry.coordinates[1], lon: geometry.coordinates[0] };
    });
}

/** Respaldo: Nominatim, limitado a la caja de la provincia. */
async function buscarNominatim(consulta) {
  const params = new URLSearchParams({
    q: consulta, format: 'jsonv2', countrycodes: 'es', viewbox: config.VIEWBOX_ZARAGOZA,
    bounded: '1', limit: '6', 'accept-language': 'es', addressdetails: '1',
  });
  const datos = await colaNominatim(() => pedirJson(`${config.NOMINATIM_URL}?${params}`));
  return datos
    .filter((r) => !r.address?.province || r.address.province === PROVINCIA)
    .map((r) => {
      const partes = r.display_name.split(',').map((s) => s.trim());
      return { nombre: partes[0], detalle: partes.slice(1, 3).join(', '), lat: Number(r.lat), lon: Number(r.lon) };
    });
}

/** Quita repetidos (una misma calle suele venir en varios tramos). */
function sinRepetidos(lista) {
  const vistos = new Set();
  return lista.filter((r) => {
    const clave = `${r.nombre}|${r.detalle}`.toLowerCase();
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/**
 * Busca un lugar dentro de la provincia de Zaragoza.
 * @param {string} consulta
 * @returns {Promise<Array<{nombre:string, detalle:string, lat:number, lon:number}>>}
 */
async function geocodificar(consulta) {
  const clave = consulta.toLowerCase().replace(/\s+/g, ' ').trim();
  if (cacheBusquedas.has(clave)) return cacheBusquedas.get(clave);

  let resultados;
  try {
    resultados = await buscarPhoton(consulta);
  } catch (err) {
    console.warn(`[geocodificar] Photon falló (${err.message}); se usa Nominatim`);
    resultados = await buscarNominatim(consulta);
  }
  resultados = sinRepetidos(resultados).slice(0, 6);

  if (cacheBusquedas.size >= MAX_CACHE) cacheBusquedas.delete(cacheBusquedas.keys().next().value);
  cacheBusquedas.set(clave, resultados);
  return resultados;
}

module.exports = { geocodificar };
