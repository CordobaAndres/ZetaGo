/**
 * Datos de DEMOSTRACIÓN (inventados) para probar la app cuando la API del MITECO
 * no está disponible. Solo se usan al arrancar con `npm run demo`.
 *
 * Las gasolineras, marcas y precios son ficticios y la app lo indica en pantalla.
 */
const { parsearHorario } = require('../utils/horario');

// [nombre de zona, lat, lon, marca, horario, g95, g98, diésel, diésel premium, glp]
const BASE = [
  ['Centro', 41.6520, -0.8810, 'DEMO NORTE', 'L-D: 24H', 1.529, 1.689, 1.459, 1.539, null],
  ['Delicias', 41.6480, -0.9050, 'DEMO LOW COST', 'L-D: 06:00-23:00', 1.419, null, 1.349, null, null],
  ['Actur', 41.6730, -0.8890, 'DEMO NORTE', 'L-D: 24H', 1.509, 1.669, 1.439, 1.519, 0.989],
  ['Las Fuentes', 41.6430, -0.8560, 'DEMO SUR', 'L-V: 07:00-22:00; S: 08:00-14:00', 1.489, 1.649, 1.419, null, null],
  ['Valdespartera', 41.6150, -0.9230, 'DEMO LOW COST', 'L-D: 24H', 1.399, null, 1.329, null, null],
  ['Plaza (PLA-ZA)', 41.6290, -0.9800, 'DEMO ENERGÍA', 'L-D: 24H', 1.459, 1.619, 1.389, 1.469, 0.949],
  ['San José', 41.6440, -0.8650, 'DEMO SUR', 'L-S: 07:00-14:00 y 16:00-21:00', 1.549, 1.709, 1.479, 1.559, null],
  ['Casablanca', 41.6300, -0.9020, 'DEMO ENERGÍA', 'L-D: 06:00-22:00', 1.499, 1.659, 1.429, 1.509, null],
  ['Utebo', 41.7090, -0.9950, 'DEMO LOW COST', 'L-D: 24H', 1.409, null, 1.339, null, null],
  ['Cuarte de Huerva', 41.5940, -0.9330, 'DEMO NORTE', 'L-D: 07:00-23:00', 1.479, 1.639, 1.409, 1.489, null],
  ['La Puebla de Alfindén', 41.6330, -0.7520, 'DEMO SUR', 'L-D: 24H', 1.439, 1.599, 1.369, null, 0.969],
  ['Zuera', 41.8680, -0.7890, 'DEMO ENERGÍA', 'L-V: 06:00-22:00; S-D: 08:00-20:00', 1.469, null, 1.399, null, null],
  ['Torrero', 41.6340, -0.8750, 'DEMO NORTE', 'L-D: 06:00-24:00', 1.539, 1.699, 1.469, 1.549, null],
  ['Oliver', 41.6420, -0.9230, 'DEMO LOW COST', 'L-D: 24H', 1.429, null, 1.359, null, null],
];

function estacionesDemo() {
  return BASE.map(([zona, lat, lon, marca, horario, g95, g98, diesel, dieselPremium, glp], i) => {
    const horarioParseado = parsearHorario(horario);
    return {
      id: `demo-${i + 1}`,
      marca,
      direccion: `Gasolinera de ejemplo (${zona})`,
      municipio: 'Zaragoza',
      localidad: zona,
      cp: '50000',
      lat,
      lon,
      horario,
      h24: Boolean(horarioParseado?.h24),
      horarioParseado,
      precios: { g95, g98, diesel, dieselPremium, glp },
    };
  });
}

module.exports = { estacionesDemo };
