/**
 * Pruebas de la normalización de la respuesta del MITECO (con datos de ejemplo).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarRespuesta, aNumero, fechaMitecoAIso } = require('../server/services/normalizar');

const ejemplo = {
  Fecha: '03/12/2026 17:05:12',
  ResultadoConsulta: 'OK',
  ListaEESSPrecio: [
    {
      'C.P.': '50017', 'Dirección': 'AVENIDA NAVARRA, 50', 'Horario': 'L-D: 24H',
      'Latitud': '41,656300', 'Localidad': 'ZARAGOZA', 'Longitud (WGS84)': '-0,912600',
      'Municipio': 'Zaragoza', 'Provincia': 'ZARAGOZA', 'Rótulo': 'Ballenoil',
      'Precio Gasoleo A': '1,399', 'Precio Gasolina 95 E5': '1,459', 'Precio Gasolina 98 E5': '',
      'Precio Gasoleo Premium': '', 'Precio Gases licuados del petróleo': '',
      'IDEESS': '1234', 'IDProvincia': '50',
    },
    {
      // Otra provincia (si se usa el endpoint de toda España): se descarta
      'C.P.': '22001', 'Dirección': 'X', 'Horario': 'L-D: 24H', 'Latitud': '42,1', 'Localidad': 'HUESCA',
      'Longitud (WGS84)': '-0,4', 'Municipio': 'Huesca', 'Provincia': 'HUESCA', 'Rótulo': 'REPSOL',
      'Precio Gasoleo A': '1,5', 'Precio Gasolina 95 E5': '1,6', 'IDEESS': '9', 'IDProvincia': '22',
    },
  ],
};

test('convierte coma decimal a número', () => {
  assert.equal(aNumero('1,459'), 1.459);
  assert.equal(aNumero(''), null);
  assert.equal(aNumero(undefined), null);
});

test('fecha del MITECO (hora de Madrid) a ISO UTC', () => {
  assert.equal(fechaMitecoAIso('03/12/2026 17:05:12'), '2026-12-03T16:05:12.000Z'); // invierno UTC+1
  assert.equal(fechaMitecoAIso('15/07/2026 12:00:00'), '2026-07-15T10:00:00.000Z'); // verano UTC+2
});

test('normaliza estaciones y filtra la provincia de Zaragoza', () => {
  const { estaciones, fechaMiteco } = normalizarRespuesta(ejemplo);
  assert.equal(fechaMiteco, '2026-12-03T16:05:12.000Z');
  assert.equal(estaciones.length, 1);
  const e = estaciones[0];
  assert.equal(e.id, '1234');
  assert.equal(e.marca, 'BALLENOIL');
  assert.equal(e.direccion, 'Avenida Navarra, 50');
  assert.equal(e.lat, 41.6563);
  assert.equal(e.lon, -0.9126);
  assert.equal(e.h24, true);
  assert.deepEqual(e.precios, { g95: 1.459, g98: null, diesel: 1.399, dieselPremium: null, glp: null });
});
