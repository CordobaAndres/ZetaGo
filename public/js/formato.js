/**
 * Formato de números y textos, y cálculo del coste real.
 * No toca el DOM, para poder probarse desde Node (test/coste.test.js).
 */

const RADIO_TIERRA_KM = 6371;

/** Escapa texto para meterlo en HTML. */
export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/** Precio por litro: 1,459 */
export const precioL = (n) => n.toFixed(3).replace('.', ',');

/** Precio por litro con símbolo: 1,459 € */
export const precioEuros = (n) => `${precioL(n)} €`;

/** Importe: 60,90 € */
export const dinero = (n) => `${n.toFixed(2).replace('.', ',')} €`;

/** Distancia legible: 850 m, 2,3 km, 12 km */
export function km(d) {
  if (d === null || d === undefined) return '';
  if (d < 1) return `${Math.round(d * 10) * 100} m`;
  return `${d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)} km`;
}

/** Fecha corta en hora de Madrid: «18 dic, 10:30» */
export function fechaHora(iso) {
  if (!iso) return '—';
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) return '—';
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid',
  }).format(f).replace('.', '');
}

/** Distancia en línea recta entre dos puntos (Haversine), en km. */
export function distanciaKm(lat1, lon1, lat2, lon2) {
  const rad = (g) => (g * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(a));
}

/**
 * Coste real de repostar en una gasolinera: el combustible que echas más el que
 * gastas en ir y volver.
 * @param {number} precio €/L
 * @param {number} distancia km (solo ida)
 * @param {number} litros litros que se van a echar
 * @param {number} consumo L/100 km del coche
 */
export function costeReal(precio, distancia, litros, consumo) {
  const repostaje = precio * litros;
  const litrosViaje = (distancia * 2 * consumo) / 100;
  const viaje = litrosViaje * precio;
  return { repostaje, litrosViaje, viaje, total: repostaje + viaje };
}

/**
 * Color de un precio: la más barata va en dorado y el resto en un degradado continuo
 * verde → naranja → rojo (t = 0 la más barata, t = 1 la más cara), con tonos apagados y naturales.
 * @param {number} t posición entre 0 y 1 en el ranking de precios
 * @param {'oscuro'|'claro'} tema tema activo, para que el texto suelto se lea bien
 * @param {boolean} oro true para la gasolinera más barata
 * @returns {{ fondo: string, solido: string, texto: string, tinta: string }}
 *   fondo: relleno de etiquetas (CSS, puede ser un degradado) · solido: color liso equivalente
 *   (puntos del mapa, bordes) · texto: color legible sobre el fondo ·
 *   tinta: color para escribir el precio directamente sobre el fondo de la app
 */
const PARADAS = [
  [0.00, 128, 38, 46],  // verde hoja
  [0.20, 124, 38, 46],  // el verde se mantiene un tramo
  [0.55, 31, 90, 54],   // naranja
  [1.00, 4, 68, 50],    // rojo
];

const DORADO = {
  fondo: 'linear-gradient(135deg, #fff0b3 0%, #f5c84c 38%, #d89b1f 72%, #f2cd63 100%)',
  solido: '#f0b429',
  texto: '#2a1a00',
};

export function colorPrecio(t, tema = 'oscuro', oro = false) {
  if (oro) return { ...DORADO, tinta: tema === 'claro' ? '#9a6a00' : '#f3c34d' };
  const x = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  let i = 0;
  while (i < PARADAS.length - 2 && x > PARADAS[i + 1][0]) i += 1;
  const [t0, h0, s0, l0] = PARADAS[i];
  const [t1, h1, s1, l1] = PARADAS[i + 1];
  const k = (x - t0) / (t1 - t0);
  const h = h0 + (h1 - h0) * k;
  const s = s0 + (s1 - s0) * k;
  const l = l0 + (l1 - l0) * k;
  const hsl = (ll) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${ll.toFixed(0)}%)`;
  return {
    fondo: hsl(l),
    solido: hsl(l),
    texto: l >= 52 ? '#1a1206' : '#ffffff',
    // En modo noche se aclara un poco y en modo día se oscurece, para que se lea sobre el fondo
    tinta: hsl(tema === 'claro' ? Math.min(l, 38) : Math.max(l, 56)),
  };
}

/** Nivel de precio para colorear: barato (tercio inferior), caro (superior) o medio. */
export function nivelPrecio(precio, minimo, maximo) {
  if (!(maximo > minimo)) return 'medio';
  const t = (precio - minimo) / (maximo - minimo);
  if (t <= 0.33) return 'barato';
  if (t >= 0.67) return 'caro';
  return 'medio';
}
