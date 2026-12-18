/** Lista de gasolineras de la hoja. */
import { esc, precioL, precioEuros, km, dinero } from './formato.js';
import { icono } from './iconos.js';

/** Texto de apertura: «Abierta», «Cerrada» o nada si no se pudo interpretar el horario. */
export function htmlApertura(g) {
  if (g.h24) return '<span class="apertura abierta">Abierta 24 h</span>';
  if (g.abierta === true) return '<span class="apertura abierta">Abierta</span>';
  if (g.abierta === false) return '<span class="apertura cerrada">Cerrada</span>';
  return '';
}

/**
 * @param {HTMLElement} ol
 * @param {Array} items [{ g, color, oro, mejor, total, dif }]
 * @param {{ orden: string, alElegir: (id: string) => void, favoritas: Set<string> }} ctx
 */
export function pintarLista(ol, items, { orden, alElegir, favoritas }) {
  ol.innerHTML = items.map(({ g, color, oro, mejor, total, dif }) => {
    let destacado = '';
    if (mejor) destacado = `<div class="fila-destacado">${icono('euro')}Mejor opción</div>`;
    else if (oro) destacado = `<div class="fila-destacado oro" style="color:${color.tinta}">${icono('medalla')}Más barata</div>`;
    const lugar = [g.direccion, g.localidad].filter(Boolean).join(', ');
    const extra = orden === 'mejor' && total !== null
      ? `<div class="fila-dif num">${dinero(total)} en total</div>`
      : dif !== null
        ? `<div class="fila-dif num">${dif > 0.0005 ? '+' : dif < -0.0005 ? '−' : ''}${precioL(Math.abs(dif))} vs. media</div>`
        : '';
    return `<li><button type="button" class="fila${oro ? ' fila-oro' : ''}" data-id="${esc(g.id)}" style="--c:${color.solido}">
      <span class="fila-info">
        ${destacado}
        <span class="fila-marca">${favoritas.has(g.id) ? icono('estrella', { tam: 14, relleno: true }) : ''}${esc(g.marca)}</span>
        <span class="fila-sub">${esc(lugar)}</span>
        <span class="fila-sub">${km(g.distancia)}${g.distancia !== null ? ' · ' : ''}${htmlApertura(g)}</span>
      </span>
      <span class="fila-precio">
        <span class="precio num" style="color:${color.tinta}">${precioEuros(g.precio)}</span>
        ${extra}
      </span>
    </button></li>`;
  }).join('');

  ol.onclick = (ev) => {
    const b = ev.target.closest('button[data-id]');
    if (b) alElegir(b.dataset.id);
  };
}

/** Esqueleto de carga. */
export const HTML_ESQUELETO = '<div class="esqueleto"><div></div><div></div><div></div><div></div></div>';

/** Caja de estado (vacío o error) con un botón opcional. */
export function htmlEstado(nombreIcono, texto, botones = []) {
  return `<div class="estado-caja">${icono(nombreIcono)}<p>${texto}</p>${
    botones.map((b) => `<button type="button" class="btn btn-secundario" data-accion="${b.accion}">${esc(b.texto)}</button>`).join('')
  }</div>`;
}
