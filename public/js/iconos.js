/** Iconos SVG de trazo (24×24). `icono(nombre)` devuelve el SVG como texto. */
const TRAZOS = {
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  filtros: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  gps: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
  abajo: '<path d="M6 9l6 6 6-6"/>',
  estrella: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  medalla: '<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/>',
  luna: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  aviso: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h0"/>',
  sinconexion: '<path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 20h0M3 3l18 18"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ruta: '<path d="M3 11l18-8-8 18-2-8z"/>',
  surtidor: '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V9l-3-3M7 8h6"/>',
  euro: '<path d="M18 6.5A7 7 0 1 0 18 17.5M4 10h9M4 14h9"/>',
};

export function icono(nombre, { tam = 20, relleno = false } = {}) {
  const trazo = TRAZOS[nombre] || '';
  return `<svg class="ico" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="${relleno ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${trazo}</svg>`;
}

/** Rellena los elementos fijos de index.html con sus iconos. */
export function pintarIconosFijos() {
  const poner = (sel, nombre, opc) => {
    document.querySelectorAll(sel).forEach((el) => { el.innerHTML = icono(nombre, opc); });
  };
  poner('#icono-filtros', 'filtros', { tam: 24 });
  poner('#icono-buscar', 'buscar');
  poner('#icono-gps', 'gps', { tam: 22 });
  poner('.btn-cerrar', 'cerrar');
  poner('#btn-localizar', 'gps', { tam: 24 });
  document.querySelectorAll('[data-icono]').forEach((el) => { el.innerHTML = icono(el.dataset.icono); });
  const campo = document.getElementById('btn-ubicacion');
  campo.insertAdjacentHTML('afterbegin', icono('pin', { tam: 22 }));
  campo.insertAdjacentHTML('beforeend', icono('abajo'));
}
