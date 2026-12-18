/**
 * Descarga de datos de la API REST de carburantes del MITECO.
 * Gestiona cabeceras, tiempo máximo de espera y reintentos con espera creciente.
 */
const config = require('../config');

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Hace una petición GET y devuelve el JSON. Lanza error si falla. */
async function pedirJson(url) {
  const res = await fetch(url, {
    headers: config.CABECERAS,
    signal: AbortSignal.timeout(config.TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`La API del MITECO respondió ${res.status} ${res.statusText}`);
  }
  const tipo = res.headers.get('content-type') || '';
  if (!tipo.includes('json')) {
    throw new Error(`La API del MITECO no devolvió JSON (${tipo || 'sin content-type'})`);
  }
  const datos = await res.json();
  if (!datos || !Array.isArray(datos.ListaEESSPrecio)) {
    throw new Error('Respuesta del MITECO sin la lista "ListaEESSPrecio"');
  }
  // El Ministerio a veces responde 200 con la lista vacía: se trata como fallo para probar otra URL
  if (!datos.ListaEESSPrecio.length) {
    throw new Error('El MITECO devolvió la lista de estaciones vacía');
  }
  if (datos.ResultadoConsulta && datos.ResultadoConsulta !== 'OK') {
    throw new Error(`El MITECO devolvió ResultadoConsulta="${datos.ResultadoConsulta}"`);
  }
  return datos;
}

/** Repite una petición varias veces, esperando 2 s, 4 s, 8 s... entre intentos. */
async function conReintentos(url) {
  let ultimoError;
  for (let intento = 1; intento <= config.REINTENTOS; intento++) {
    try {
      return await pedirJson(url);
    } catch (err) {
      ultimoError = err;
      console.warn(`[miteco] Intento ${intento}/${config.REINTENTOS} fallido: ${err.message}`);
      if (intento < config.REINTENTOS) await esperar(2000 * 2 ** (intento - 1));
    }
  }
  throw ultimoError;
}

/**
 * Descarga las estaciones de la provincia de Zaragoza.
 * Prueba cada URL de config.URLS_DESCARGA en orden (dos servidores; por provincia y,
 * si no, España entera, que se filtra después en normalizar.js).
 * @returns {Promise<object>} respuesta cruda del MITECO
 */
async function descargarEstaciones() {
  let ultimoError;
  for (const url of config.URLS_DESCARGA) {
    try {
      const datos = await conReintentos(url);
      console.log(`[miteco] Datos descargados de ${new URL(url).host}`);
      return datos;
    } catch (err) {
      ultimoError = err;
      console.warn(`[miteco] Falló ${url}: ${err.message}`);
    }
  }
  throw ultimoError;
}

module.exports = { descargarEstaciones };
