/**
 * Rutas de la API de zetago (/api/...).
 *
 *   GET /api/gasolineras?combustible=g95&lat=..&lon=..&radio=5
 *   GET /api/combustibles
 *   GET /api/estado
 *   GET /api/geocodificar?q=Delicias
 */
const express = require('express');
const config = require('../config');
const cache = require('../services/cache');
const { geocodificar } = require('../services/geocodificador');
const { distanciaKm } = require('../utils/distancia');
const { estaAbierta } = require('../utils/horario');

const router = express.Router();

const redondear = (n, dec) => Number(n.toFixed(dec));

/** Número dentro de un rango, o null si no es válido. */
function numeroEnRango(valor, min, max) {
  if (valor === undefined || valor === '') return null;
  const n = Number(valor);
  return Number.isFinite(n) && n >= min && n <= max ? n : NaN;
}

function error(res, estado, codigo, mensaje) {
  return res.status(estado).json({ error: codigo, mensaje });
}

router.get('/combustibles', (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({
    combustibles: Object.entries(config.COMBUSTIBLES).map(([id, c]) => ({ id, nombre: c.nombre })),
    radios: config.RADIOS,
    centro: config.CENTRO_ZARAGOZA,
  });
});

router.get('/estado', (req, res) => {
  const e = cache.obtener();
  res.set('Cache-Control', 'no-store');
  res.json({
    estaciones: e.estaciones.length,
    fechaMiteco: e.fechaMiteco,
    descargado: e.descargado,
    ultimoIntento: e.ultimoIntento,
    ultimoError: e.ultimoError,
    cargando: e.cargando,
    demo: config.DEMO,
  });
});

router.get('/gasolineras', (req, res) => {
  const idComb = req.query.combustible || 'g95';
  const comb = Object.hasOwn(config.COMBUSTIBLES, idComb) ? config.COMBUSTIBLES[idComb] : null;
  if (!comb) return error(res, 400, 'COMBUSTIBLE_INVALIDO', 'Combustible no válido.');

  const lat = numeroEnRango(req.query.lat, -90, 90);
  const lon = numeroEnRango(req.query.lon, -180, 180);
  const radio = numeroEnRango(req.query.radio, 0.1, 100);
  if ([lat, lon, radio].some(Number.isNaN)) {
    return error(res, 400, 'PARAMETROS_INVALIDOS', 'lat, lon o radio no son válidos.');
  }
  const conPosicion = lat !== null && lon !== null;

  const datos = cache.obtener();
  if (!datos.estaciones.length) {
    return error(
      res, 503, 'SIN_DATOS',
      datos.ultimoError
        ? `Aún no hay precios disponibles (${datos.ultimoError}).`
        : 'Descargando los precios, vuelve a intentarlo en unos segundos.'
    );
  }

  const ahora = new Date();
  const lista = [];
  for (const e of datos.estaciones) {
    const precio = e.precios[idComb];
    if (precio === null || precio === undefined) continue; // no vende este combustible
    const distancia = conPosicion ? distanciaKm(lat, lon, e.lat, e.lon) : null;
    if (conPosicion && radio !== null && distancia > radio) continue;
    lista.push({
      id: e.id,
      marca: e.marca,
      direccion: e.direccion,
      localidad: e.localidad,
      municipio: e.municipio,
      cp: e.cp,
      lat: e.lat,
      lon: e.lon,
      horario: e.horario,
      h24: e.h24,
      abierta: estaAbierta(e.horarioParseado, ahora),
      precio,
      distancia: distancia === null ? null : redondear(distancia, 2),
    });
  }
  lista.sort((a, b) => a.precio - b.precio || (a.distancia ?? 0) - (b.distancia ?? 0));

  const precios = lista.map((g) => g.precio);
  const estadisticas = precios.length
    ? {
        media: redondear(precios.reduce((s, p) => s + p, 0) / precios.length, 3),
        minimo: Math.min(...precios),
        maximo: Math.max(...precios),
      }
    : { media: null, minimo: null, maximo: null };

  res.set('Cache-Control', 'no-cache');
  res.json({
    fuente: 'Datos: MITECO',
    demo: config.DEMO,
    fechaMiteco: datos.fechaMiteco,
    descargado: datos.descargado,
    desdeCopia: Boolean(datos.ultimoError),
    errorActualizacion: datos.ultimoError,
    combustible: { id: idComb, nombre: comb.nombre },
    total: lista.length,
    estadisticas,
    marcas: [...new Set(lista.map((g) => g.marca))].sort((a, b) => a.localeCompare(b, 'es')),
    gasolineras: lista,
  });
});

router.get('/geocodificar', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 3 || q.length > 150) {
    return error(res, 400, 'CONSULTA_INVALIDA', 'Escribe al menos 3 caracteres.');
  }
  try {
    const resultados = await geocodificar(q);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ resultados });
  } catch (err) {
    console.error('[geocodificar]', err.message);
    error(res, 502, 'GEOCODIFICACION_NO_DISPONIBLE', 'No se pudo buscar la dirección ahora mismo.');
  }
});

module.exports = router;
