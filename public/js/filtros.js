/** Diálogo de filtros y ajustes. */
import { esc } from './formato.js';

/**
 * @param {{ dialogo: HTMLDialogElement, abrir: HTMLElement, radios: number[],
 *           obtenerPrefs: () => object, alAplicar: (cambios: object) => void,
 *           alRestablecer: () => void }} opciones
 */
export function iniciarFiltros({ dialogo, abrir, radios, obtenerPrefs, alAplicar, alRestablecer }) {
  const form = dialogo.querySelector('#form-filtros');
  const contRadios = dialogo.querySelector('#radios');
  const marca = dialogo.querySelector('#f-marca');

  contRadios.innerHTML = radios
    .map((r) => `<input type="radio" name="radio" id="radio-${r}" value="${r}"><label for="radio-${r}">${r} km</label>`)
    .join('');

  function rellenar() {
    const p = obtenerPrefs();
    form.elements.radio.value = String(p.radio);
    form.querySelector('#f-abiertas').checked = p.soloAbiertas;
    form.querySelector('#f-24h').checked = p.solo24h;
    form.querySelector('#f-favoritas').checked = p.soloFavoritas;
    marca.value = p.marca;
    if (marca.value !== p.marca) marca.value = '';
    form.querySelector('#f-litros').value = p.litros;
    form.querySelector('#f-consumo').value = p.consumo;
    form.elements.tema.value = p.tema;
  }

  abrir.addEventListener('click', () => { rellenar(); dialogo.showModal(); });

  dialogo.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-cerrar]') || ev.target === dialogo) dialogo.close('cancelar');
  });

  dialogo.querySelector('#btn-limpiar-filtros').addEventListener('click', () => {
    dialogo.close('restablecer');
    alRestablecer();
  });

  dialogo.addEventListener('close', () => {
    if (dialogo.returnValue !== 'aplicar') return;
    const num = (id, min, max, defecto) => {
      const v = Number(form.querySelector(id).value);
      return Number.isFinite(v) && v >= min && v <= max ? v : defecto;
    };
    const p = obtenerPrefs();
    alAplicar({
      radio: Number(form.elements.radio.value) || p.radio,
      soloAbiertas: form.querySelector('#f-abiertas').checked,
      solo24h: form.querySelector('#f-24h').checked,
      soloFavoritas: form.querySelector('#f-favoritas').checked,
      marca: marca.value,
      litros: num('#f-litros', 1, 200, p.litros),
      consumo: num('#f-consumo', 1, 40, p.consumo),
      tema: form.elements.tema.value === 'claro' ? 'claro' : 'oscuro',
    });
    dialogo.returnValue = '';
  });

  return {
    /** Actualiza la lista de marcas disponibles. */
    ponerMarcas(marcas, actual) {
      marca.innerHTML = `<option value="">Todas</option>${marcas.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}`;
      marca.value = actual;
    },
  };
}
