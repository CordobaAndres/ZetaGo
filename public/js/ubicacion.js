/** Ubicación: GPS del navegador y diálogo para buscar una dirección o barrio. */
import { buscarDireccion } from './api.js';
import { esc } from './formato.js';
import { icono } from './iconos.js';

/** Pide la posición al navegador. Rechaza con { codigo } si se deniega o no está disponible. */
export function obtenerGps() {
  return new Promise((resolver, rechazar) => {
    if (!('geolocation' in navigator)) {
      rechazar({ codigo: 'NO_DISPONIBLE' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => rechazar({ codigo: e.code === 1 ? 'DENEGADO' : 'NO_DISPONIBLE' }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
    );
  });
}

/**
 * @param {{ dialogo: HTMLDialogElement, abrir: HTMLElement,
 *           alElegir: (u: {lat:number, lon:number, texto:string, origen:string}) => void,
 *           alPedirGps: () => Promise<void> }} opciones
 */
export function iniciarDialogoUbicacion({ dialogo, abrir, alElegir, alPedirGps }) {
  const form = dialogo.querySelector('#form-direccion');
  const input = dialogo.querySelector('#input-direccion');
  const lista = dialogo.querySelector('#resultados-direccion');
  const btnGps = dialogo.querySelector('#btn-gps');
  let resultados = [];
  let numeroBusqueda = 0;
  let temporizador = null;

  const mensaje = (texto) => { lista.innerHTML = `<li class="mensaje">${esc(texto)}</li>`; };

  async function buscar() {
    const texto = input.value.trim();
    if (texto.length < 3) { lista.innerHTML = ''; return; }
    const mia = ++numeroBusqueda;
    mensaje('Buscando…');
    try {
      const r = await buscarDireccion(texto);
      if (mia !== numeroBusqueda) return;
      resultados = r;
      if (!r.length) { mensaje('No se encontró ese lugar. Prueba con otra calle o barrio.'); return; }
      lista.innerHTML = r.map((x, i) => `<li><button type="button" data-i="${i}">${icono('pin')}<span>${esc(x.nombre)}${x.detalle ? `<small>${esc(x.detalle)}</small>` : ''}</span></button></li>`).join('');
    } catch (err) {
      if (mia !== numeroBusqueda) return;
      mensaje(err.codigo === 'SIN_CONEXION' ? 'Sin conexión: no se puede buscar ahora.' : 'No se pudo buscar ahora mismo. Inténtalo de nuevo.');
    }
  }

  form.addEventListener('submit', (ev) => { ev.preventDefault(); clearTimeout(temporizador); buscar(); });
  input.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(buscar, 400); });

  lista.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-i]');
    if (!b) return;
    const r = resultados[Number(b.dataset.i)];
    dialogo.close();
    alElegir({ lat: r.lat, lon: r.lon, texto: r.nombre, origen: 'manual' });
  });

  btnGps.addEventListener('click', async () => {
    btnGps.disabled = true;
    try { await alPedirGps(); dialogo.close(); } finally { btnGps.disabled = false; }
  });

  dialogo.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-cerrar]') || ev.target === dialogo) dialogo.close();
  });

  abrir.addEventListener('click', () => {
    input.value = '';
    lista.innerHTML = '';
    dialogo.showModal();
  });
}
