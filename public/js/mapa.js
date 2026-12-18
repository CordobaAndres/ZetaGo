/**
 * Mapa Leaflet: puntos en un único lienzo (canvas) y etiquetas de precio sin solaparse.
 * Usa el estilo Alidade Smooth de Stadia Maps y, si lo rechaza, OpenStreetMap con filtro.
 */
import { icono } from './iconos.js';
import { precioL } from './formato.js';

const ANCHO_ETIQUETA = 64;
const ALTO_ETIQUETA = 34;
const MAX_ETIQUETAS = 70;
const ZOOM_POR_RADIO = { 2: 14, 5: 13, 10: 12, 20: 11 };
// Stadia Maps solo sirve su estilo gratis en localhost; en un dominio o IP pública exige registrarlo
// y devuelve una imagen «Invalid authentication 401» (que no cuenta como error de carga). Por eso
// fuera de localhost se usa OpenStreetMap directamente.
const STADIA_PERMITIDO = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export function crearMapa({ elemento, centro, alSeleccionar }) {
  const lienzo = L.canvas({ padding: 0.3 });
  const mapa = L.map(elemento, { zoomControl: false, preferCanvas: true, attributionControl: true, zoomSnap: 0.5 })
    .setView([centro.lat, centro.lon], 13);
  L.control.zoom({ position: 'topright' }).addTo(mapa);
  mapa.attributionControl.setPrefix(false);

  let tema = 'oscuro';
  let capaTeselas = null;
  let usandoRespaldo = !STADIA_PERMITIDO;
  let errores = 0;

  function ponerTeselas() {
    if (capaTeselas) capaTeselas.remove();
    if (usandoRespaldo) {
      capaTeselas = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        className: tema === 'claro' ? 'teselas-osm-claro' : 'teselas-osm-oscuro',
        attribution: '© colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
    } else {
      const estilo = tema === 'claro' ? 'alidade_smooth' : 'alidade_smooth_dark';
      capaTeselas = L.tileLayer(`https://tiles.stadiamaps.com/tiles/${estilo}/{z}/{x}/{y}{r}.png`, {
        maxZoom: 20,
        className: 'teselas',
        attribution: '© <a href="https://stadiamaps.com/">Stadia Maps</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      // Si Stadia rechaza el dominio, cambia sola a OpenStreetMap
      capaTeselas.on('tileerror', () => {
        errores += 1;
        if (errores >= 3 && !usandoRespaldo) {
          usandoRespaldo = true;
          ponerTeselas();
        }
      });
    }
    capaTeselas.addTo(mapa);
  }
  ponerTeselas();

  const capaPuntos = L.layerGroup().addTo(mapa);
  const capaEtiquetas = L.layerGroup().addTo(mapa);
  let marcadorYo = null;
  let circuloRadio = null;
  let estaciones = []; // [{ g, rango, color, oro }]
  let seleccionada = null;

  function pintarPuntos() {
    capaPuntos.clearLayers();
    for (const e of estaciones) {
      L.circleMarker([e.g.lat, e.g.lon], {
        renderer: lienzo, radius: 6, weight: 2, color: '#0b0c0e', fillColor: e.color.solido, fillOpacity: 1,
      }).on('click', () => alSeleccionar(e.g.id)).addTo(capaPuntos);
    }
  }

  /** Dibuja etiquetas de precio sin que se solapen: primero la elegida, la más barata y las demás por precio. */
  function pintarEtiquetas() {
    capaEtiquetas.clearLayers();
    const tam = mapa.getSize();
    const cajas = [];
    const libre = (x, y) => cajas.every((c) => Math.abs(c.x - x) > ANCHO_ETIQUETA || Math.abs(c.y - y) > ALTO_ETIQUETA);
    const candidatas = [...estaciones].sort((a, b) => {
      const pa = (a.g.id === seleccionada ? -2 : 0) + (a.oro ? -1 : 0);
      const pb = (b.g.id === seleccionada ? -2 : 0) + (b.oro ? -1 : 0);
      return pa - pb || a.rango - b.rango;
    });
    let n = 0;
    for (const e of candidatas) {
      if (n >= MAX_ETIQUETAS) break;
      const p = mapa.latLngToContainerPoint([e.g.lat, e.g.lon]);
      if (p.x < -30 || p.y < -10 || p.x > tam.x + 30 || p.y > tam.y + 60) continue;
      const forzada = e.g.id === seleccionada || e.oro;
      if (!forzada && !libre(p.x, p.y - ALTO_ETIQUETA / 2)) continue;
      cajas.push({ x: p.x, y: p.y - ALTO_ETIQUETA / 2 });
      const clases = ['pin', e.oro ? 'oro' : '', e.g.id === seleccionada ? 'seleccionado' : ''].filter(Boolean).join(' ');
      const html = `<div class="${clases}" style="background:${e.color.fondo};color:${e.color.texto}">${e.oro ? icono('medalla') : ''}${precioL(e.g.precio)}</div>`;
      L.marker([e.g.lat, e.g.lon], {
        icon: L.divIcon({ className: '', html, iconSize: [0, 0] }),
        zIndexOffset: e.g.id === seleccionada ? 2000 : e.oro ? 1000 : Math.round(1000 - e.rango),
        keyboard: false,
      }).on('click', () => alSeleccionar(e.g.id)).addTo(capaEtiquetas);
      n += 1;
    }
  }

  mapa.on('moveend zoomend', pintarEtiquetas);

  return {
    /** estaciones: [{ g, rango, color, oro }] */
    poner(lista, idSeleccionada) {
      estaciones = lista;
      seleccionada = idSeleccionada;
      pintarPuntos();
      pintarEtiquetas();
    },
    seleccionar(id, { centrar = true } = {}) {
      seleccionada = id;
      pintarEtiquetas();
      const e = estaciones.find((x) => x.g.id === id);
      if (e && centrar) {
        const visibleAbajo = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hoja-visible')) || 0;
        const desplazo = Math.round(visibleAbajo / 2);
        const p = mapa.project([e.g.lat, e.g.lon], mapa.getZoom()).add([0, desplazo]);
        mapa.panTo(mapa.unproject(p, mapa.getZoom()), { animate: true });
      }
    },
    /** Marca la posición del usuario y encuadra el radio de búsqueda. */
    ubicar(lat, lon, radioKm, { encuadrar = true } = {}) {
      if (!marcadorYo) {
        marcadorYo = L.marker([lat, lon], {
          icon: L.divIcon({ className: '', html: '<div class="yo"></div>', iconSize: [0, 0] }),
          interactive: false, keyboard: false, zIndexOffset: -1000,
        }).addTo(mapa);
      } else {
        marcadorYo.setLatLng([lat, lon]);
      }
      if (circuloRadio) circuloRadio.remove();
      circuloRadio = L.circle([lat, lon], {
        radius: radioKm * 1000, interactive: false, weight: 1, dashArray: '4 6',
        color: '#4c9dff', opacity: 0.55, fillColor: '#4c9dff', fillOpacity: 0.04,
      }).addTo(mapa);
      if (encuadrar) this.encuadrar(lat, lon, radioKm);
    },
    encuadrar(lat, lon, radioKm) {
      const barra = document.querySelector('.barra')?.offsetHeight || 0;
      const abajo = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hoja-visible')) || 0;
      const escritorio = window.matchMedia('(min-width: 900px)').matches;
      const limites = L.latLng(lat, lon).toBounds(radioKm * 2000);
      mapa.fitBounds(limites, {
        paddingTopLeft: [8, escritorio ? 8 : barra + 4],
        paddingBottomRight: [8, escritorio ? 8 : abajo + 8],
        maxZoom: ZOOM_POR_RADIO[radioKm] ? ZOOM_POR_RADIO[radioKm] + 1 : 15,
        animate: true,
      });
    },
    ponerTema(nuevo) {
      tema = nuevo;
      ponerTeselas();
      pintarPuntos();
    },
    invalidar() { mapa.invalidateSize(); },
  };
}
