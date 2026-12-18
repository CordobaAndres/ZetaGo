/**
 * Pruebas de la fórmula de "mejor opción" (public/js/formato.js es un módulo ES).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

test('coste real = precio × litros + viaje de ida y vuelta', async () => {
  const { costeReal } = await import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'formato.js')));
  // 40 L a 1,50 € + 2 × 5 km × 6 L/100 km = 0,6 L de viaje → 0,90 €
  const c = costeReal(1.5, 5, 40, 6);
  assert.equal(c.repostaje, 60);
  assert.ok(Math.abs(c.litrosViaje - 0.6) < 1e-9);
  assert.ok(Math.abs(c.viaje - 0.9) < 1e-9);
  assert.ok(Math.abs(c.total - 60.9) < 1e-9);
});

test('una gasolinera algo más barata pero lejos puede salir peor', async () => {
  const { costeReal } = await import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'formato.js')));
  const cerca = costeReal(1.52, 1, 40, 7);   // 60,80 + 0,21
  const lejos = costeReal(1.50, 18, 40, 7);  // 60,00 + 3,78
  assert.ok(cerca.total < lejos.total);
});
