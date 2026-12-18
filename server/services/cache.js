/**
 * Caché de estaciones: en memoria + copia en disco.
 *
 * - Al arrancar carga la última copia guardada (si existe) para responder al instante.
 * - Refresca desde el MITECO cada 30 minutos.
 * - Si la descarga falla, se sigue sirviendo la última copia buena y se guarda el error.
 */
const fs = require('fs/promises');
const path = require('path');
const config = require('../config');
const { descargarEstaciones } = require('./miteco');
const { normalizarRespuesta } = require('./normalizar');

const REINTENTO_SIN_DATOS_MS = 2 * 60 * 1000;

const estado = {
  estaciones: [], // estaciones normalizadas
  fechaMiteco: null, // fecha que indica el MITECO en su respuesta (ISO)
  descargado: null, // cuándo descargamos los datos con éxito (ISO)
  ultimoIntento: null, // último intento de descarga (ISO)
  ultimoError: null, // mensaje del último error, o null si fue bien
  actualizando: null, // promesa de la descarga en curso (evita descargas simultáneas)
};

/** Guarda la copia en disco de forma atómica (escribe a temporal y renombra). */
async function guardarEnDisco() {
  const datos = {
    estaciones: estado.estaciones,
    fechaMiteco: estado.fechaMiteco,
    descargado: estado.descargado,
  };
  await fs.mkdir(path.dirname(config.ARCHIVO_CACHE), { recursive: true });
  const tmp = `${config.ARCHIVO_CACHE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(datos));
  await fs.rename(tmp, config.ARCHIVO_CACHE);
}

/** Carga la copia del disco, si existe. */
async function cargarDeDisco() {
  try {
    const datos = JSON.parse(await fs.readFile(config.ARCHIVO_CACHE, 'utf8'));
    if (Array.isArray(datos.estaciones) && datos.estaciones.length) {
      estado.estaciones = datos.estaciones;
      estado.fechaMiteco = datos.fechaMiteco;
      estado.descargado = datos.descargado;
      console.log(
        `[cache] Copia local cargada: ${datos.estaciones.length} estaciones (descargada ${datos.descargado})`
      );
    }
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[cache] No se pudo leer la copia local: ${err.message}`);
  }
}

/** Descarga datos nuevos. Si ya hay una descarga en marcha, reutiliza esa. */
function actualizar() {
  if (estado.actualizando) return estado.actualizando;
  estado.actualizando = (async () => {
    estado.ultimoIntento = new Date().toISOString();
    try {
      const crudo = await descargarEstaciones();
      const { estaciones, fechaMiteco } = normalizarRespuesta(crudo);
      if (!estaciones.length) throw new Error('La respuesta no contiene estaciones de Zaragoza');
      estado.estaciones = estaciones;
      estado.fechaMiteco = fechaMiteco;
      estado.descargado = new Date().toISOString();
      estado.ultimoError = null;
      console.log(`[cache] Actualizado: ${estaciones.length} estaciones (MITECO ${fechaMiteco})`);
      await guardarEnDisco().catch((e) =>
        console.warn(`[cache] No se pudo guardar la copia local: ${e.message}`)
      );
    } catch (err) {
      estado.ultimoError = err.message;
      if (estado.estaciones.length) {
        console.error(`[cache] Error al actualizar: ${err.message}. Se mantiene la última copia.`);
      } else {
        // Sin ningún dato no podemos esperar 30 min: se reintenta pronto
        console.error(`[cache] Error al actualizar: ${err.message}. Sin datos aún; reintento en 2 min.`);
        setTimeout(actualizar, REINTENTO_SIN_DATOS_MS).unref();
      }
    } finally {
      estado.actualizando = null;
    }
  })();
  return estado.actualizando;
}

/**
 * Arranca la caché: carga el disco, lanza la primera descarga y programa el refresco.
 * No espera a la descarga si ya hay copia local, para que el servidor arranque rápido.
 */
async function iniciar() {
  if (config.DEMO) {
    // Modo demo: datos inventados, sin descargar ni guardar nada
    estado.estaciones = require('./demo').estacionesDemo();
    estado.fechaMiteco = new Date().toISOString();
    estado.descargado = estado.fechaMiteco;
    console.log(`[cache] MODO DEMO: ${estado.estaciones.length} gasolineras de ejemplo (precios NO reales)`);
    return;
  }
  await cargarDeDisco();
  const primera = actualizar();
  if (!estado.estaciones.length) await primera;
  const t = setInterval(actualizar, config.INTERVALO_REFRESCO_MS);
  t.unref(); // no impide que el proceso termine
}

/** Devuelve una vista de solo lectura del estado actual. */
function obtener() {
  return {
    estaciones: estado.estaciones,
    fechaMiteco: estado.fechaMiteco,
    descargado: estado.descargado,
    ultimoIntento: estado.ultimoIntento,
    ultimoError: estado.ultimoError,
    cargando: Boolean(estado.actualizando),
  };
}

module.exports = { iniciar, actualizar, obtener };
