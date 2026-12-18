/**
 * Pruebas del intérprete de horarios y de la distancia.
 * Ejecutar: npm test
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { parsearHorario, estaAbierta } = require('../server/utils/horario');
const { distanciaKm } = require('../server/utils/distancia');

// Fechas fijas en hora de Madrid (invierno, UTC+1)
const lunes10h = new Date('2026-12-07T09:00:00Z');   // lunes 10:00
const sabado16h = new Date('2026-12-12T15:00:00Z');  // sábado 16:00
const domingo3h = new Date('2026-12-13T02:00:00Z');  // domingo 03:00
const lunes23h = new Date('2026-12-07T22:30:00Z');   // lunes 23:30

test('L-D: 24H es 24 horas y siempre abierta', () => {
  const h = parsearHorario('L-D: 24H');
  assert.equal(h.h24, true);
  assert.equal(estaAbierta(h, domingo3h), true);
});

test('franja diaria simple', () => {
  const h = parsearHorario('L-D: 06:00-22:00');
  assert.equal(h.h24, false);
  assert.equal(estaAbierta(h, lunes10h), true);
  assert.equal(estaAbierta(h, domingo3h), false);
  assert.equal(estaAbierta(h, lunes23h), false);
});

test('varios bloques de días', () => {
  const h = parsearHorario('L-V: 07:00-21:00; S: 08:00-14:00');
  assert.equal(estaAbierta(h, lunes10h), true);
  assert.equal(estaAbierta(h, sabado16h), false);
  assert.equal(estaAbierta(h, domingo3h), false); // domingo no aparece → cerrada
});

test('varias franjas en un día ("y")', () => {
  const h = parsearHorario('L-S: 07:00-14:00 y 16:00-21:00');
  assert.equal(estaAbierta(h, sabado16h), true);
  assert.equal(estaAbierta(h, lunes10h), true);
});

test('franja que cruza la medianoche', () => {
  const h = parsearHorario('L-D: 22:00-06:00');
  assert.equal(estaAbierta(h, lunes23h), true);
  assert.equal(estaAbierta(h, domingo3h), true);
  assert.equal(estaAbierta(h, lunes10h), false);
});

test('24H solo algunos días no es 24 horas', () => {
  const h = parsearHorario('L-V: 24H; S-D: 08:00-20:00');
  assert.equal(h.h24, false);
  assert.equal(estaAbierta(h, lunes10h), true);
  assert.equal(estaAbierta(h, domingo3h), false);
});

test('horario desconocido devuelve null', () => {
  assert.equal(parsearHorario(''), null);
  assert.equal(parsearHorario('Consultar'), null);
  assert.equal(estaAbierta(null), null);
});

test('distancia Pilar → Estación Delicias ≈ 2,9 km', () => {
  const d = distanciaKm(41.6563, -0.8787, 41.6589, -0.9126);
  assert.ok(d > 2.6 && d < 3.1, `distancia ${d}`);
});
