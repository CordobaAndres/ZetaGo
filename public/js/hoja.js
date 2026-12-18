/**
 * Hoja inferior deslizable (solo móvil).
 *
 * Posiciones:
 *   asomada  → solo se ve el asa y el título; es como se abre la página.
 *   media    → ~60 % de la pantalla (al arrastrar a medias y al abrir la ficha de una gasolinera).
 *   completa → sube hasta justo debajo del selector de combustible, sin taparlo; la lista se desplaza.
 *
 * Gestos:
 *   · Un toque en el asa o en la cabecera: asomada ⇄ completa (sube del todo si está escondida, baja si no).
 *   · Arrastrar el asa, la cabecera o la propia lista: sigue al dedo y, al soltar, se queda en la
 *     posición más cercana (un gesto rápido salta a la siguiente). Arrastrar hacia abajo la esconde.
 *   · Con la hoja completa, la lista se desplaza; si ya está arriba del todo, arrastrar hacia abajo
 *     la baja.
 *
 * En escritorio (≥900 px) es un panel lateral fijo y no se arrastra.
 */
const ESCRITORIO = window.matchMedia('(min-width: 900px)');
const ASOMADA_PX = 88;      // asa + título + resumen
const UMBRAL_TOQUE_PX = 8;  // por debajo de este movimiento es un toque, no un arrastre
const VELOCIDAD_GESTO = 0.45; // px/ms a partir de los cuales el gesto «salta» de posición
const ORDEN = ['asomada', 'media', 'completa'];

export function crearHoja({ hoja, arrastres, alCambiar }) {
  let posicion = 'asomada';
  let arrastre = null;   // { y0, v0, t0, y, visible, activo }
  let evitarClic = false;

  const alto = () => hoja.offsetHeight;
  const visibles = () => {
    const h = alto();
    return {
      asomada: Math.min(ASOMADA_PX, h),
      media: Math.min(Math.round(window.innerHeight * 0.6), h),
      completa: h,
    };
  };

  function aplicar(visible, animar = true) {
    hoja.classList.toggle('arrastrando', !animar);
    if (ESCRITORIO.matches) {
      hoja.style.removeProperty('--hoja-y');
      return;
    }
    hoja.style.setProperty('--hoja-y', `${alto() - visible}px`);
  }

  function poner(nueva, animar = true) {
    posicion = nueva;
    const v = visibles()[nueva];
    aplicar(v, animar);
    document.documentElement.style.setProperty(
      '--hoja-visible', ESCRITORIO.matches ? '0px' : `${Math.min(v, Math.round(window.innerHeight * 0.6))}px`
    );
    hoja.dataset.posicion = nueva;
    alCambiar?.(nueva);
  }

  /** Toque: si está escondida sube del todo (hasta justo debajo del selector de combustible); si no, baja. */
  const alternar = () => poner(posicion === 'asomada' ? 'completa' : 'asomada');

  // ---- Arrastre (común a puntero y táctil) ----
  function empezar(y) {
    arrastre = { y0: y, y, v0: visibles()[posicion], t0: performance.now(), visible: visibles()[posicion], activo: false };
  }

  function mover(y) {
    if (!arrastre) return;
    arrastre.y = y;
    if (!arrastre.activo && Math.abs(y - arrastre.y0) < UMBRAL_TOQUE_PX) return;
    arrastre.activo = true;
    const v = visibles();
    arrastre.visible = Math.max(60, Math.min(v.completa, arrastre.v0 + (arrastre.y0 - y)));
    aplicar(arrastre.visible, false);
  }

  /** Suelta: devuelve true si fue un arrastre (y no un toque). */
  function terminar() {
    if (!arrastre) return false;
    const a = arrastre;
    arrastre = null;
    if (!a.activo) return false;
    const v = visibles();
    const velocidad = (a.y0 - a.y) / Math.max(performance.now() - a.t0, 1); // + = hacia arriba
    let destino;
    if (Math.abs(velocidad) > VELOCIDAD_GESTO) {
      const i = ORDEN.indexOf(posicion) + (velocidad > 0 ? 1 : -1);
      destino = ORDEN[Math.max(0, Math.min(ORDEN.length - 1, i))];
    } else {
      destino = ORDEN.reduce((mejor, p) => (Math.abs(v[p] - a.visible) < Math.abs(v[mejor] - a.visible) ? p : mejor));
    }
    poner(destino);
    return true;
  }

  // ---- Asa y cabecera: eventos de puntero ----
  for (const el of arrastres) {
    el.addEventListener('pointerdown', (ev) => {
      if (ESCRITORIO.matches || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      empezar(ev.clientY);
      try { el.setPointerCapture(ev.pointerId); } catch { /* ya liberado */ }
    });
    el.addEventListener('pointermove', (ev) => mover(ev.clientY));
    el.addEventListener('pointerup', () => {
      if (!terminar()) alternar(); // sin arrastre = toque
    });
    el.addEventListener('pointercancel', () => { terminar(); });
  }

  // ---- Lista y ficha: eventos táctiles ----
  // Con la hoja a medias o asomada la lista no se desplaza: arrastrar sobre ella mueve la hoja.
  // Con la hoja completa la lista se desplaza; solo si ya está arriba del todo, arrastrar hacia
  // abajo baja la hoja.
  let desplazable = null;
  hoja.addEventListener('touchstart', (ev) => {
    desplazable = ev.target.closest('.hoja-scroll, .detalle-cuerpo');
    if (ESCRITORIO.matches || !desplazable || ev.touches.length !== 1) { desplazable = null; return; }
    empezar(ev.touches[0].clientY);
  }, { passive: true });

  hoja.addEventListener('touchmove', (ev) => {
    if (!desplazable || !arrastre) return;
    const y = ev.touches[0].clientY;
    if (!arrastre.activo) {
      const dy = y - arrastre.y0;
      const puedeArrastrar = posicion !== 'completa' || (desplazable.scrollTop <= 0 && dy > UMBRAL_TOQUE_PX);
      if (!puedeArrastrar) { arrastre = null; return; } // es un desplazamiento normal de la lista
    }
    ev.preventDefault();
    mover(y);
  }, { passive: false });

  const finTactil = () => {
    if (terminar()) {
      // Evita que el dedo, al soltarse sobre una fila, abra su ficha
      evitarClic = true;
      setTimeout(() => { evitarClic = false; }, 350);
    }
    arrastre = null;
    desplazable = null;
  };
  hoja.addEventListener('touchend', finTactil);
  hoja.addEventListener('touchcancel', finTactil);
  hoja.addEventListener('click', (ev) => {
    if (evitarClic) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);

  // Teclado y lectores de pantalla: el botón oculto del asa
  document.getElementById('btn-expandir').addEventListener('click', alternar);

  window.addEventListener('resize', () => poner(posicion, false));
  ESCRITORIO.addEventListener('change', () => poner(posicion, false));
  poner('asomada', false);

  return { poner, posicion: () => posicion };
}
