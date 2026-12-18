/** Ficha de una gasolinera: precio, horario, ahorro, coste real y «Cómo llegar». */
import { esc, precioL, dinero, km, costeReal } from './formato.js';
import { icono } from './iconos.js';
import { htmlApertura } from './lista.js';

export function pintarFicha(contenedor, { g, color, combustible, media, prefs, favorita, alVolver, alFavorita }) {
  const coste = g.distancia !== null ? costeReal(g.precio, g.distancia, prefs.litros, prefs.consumo) : null;
  const lugar = [g.direccion, [g.cp, g.localidad].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  // Ahorro frente a la media de la zona
  let ahorro = '';
  if (media) {
    const diferencia = media - g.precio;
    const euros = diferencia * prefs.litros;
    if (diferencia > 0.0005) {
      ahorro = `<strong>${precioL(diferencia)} €/L por debajo de la media</strong> de la zona (${precioL(media)} €): ahorras ${dinero(euros)} echando ${prefs.litros} L.`;
    } else if (diferencia < -0.0005) {
      ahorro = `${precioL(-diferencia)} €/L por encima de la media de la zona (${precioL(media)} €).`;
    } else {
      ahorro = 'Precio igual a la media de la zona.';
    }
  }

  const destino = `${g.lat},${g.lon}`;
  contenedor.innerHTML = `
    <div class="detalle-cabecera">
      <button type="button" class="btn-icono" data-volver aria-label="Volver a la lista">${icono('atras', { tam: 24 })}</button>
      <h2 tabindex="-1">${esc(g.marca)}</h2>
      <button type="button" class="btn-icono btn-fav" data-fav aria-pressed="${favorita}" aria-label="${favorita ? 'Quitar de favoritas' : 'Añadir a favoritas'}">${icono('estrella', { tam: 24, relleno: favorita })}</button>
    </div>
    <div class="detalle-cuerpo">
      <div class="detalle-precio"><span class="precio num" style="color:${color.tinta}">${precioL(g.precio)}</span><span class="unidad">€/L</span></div>
      <p class="detalle-comb">${esc(combustible)}</p>
      ${ahorro ? `<p class="explicacion" style="padding:8px 0 0">${ahorro}</p>` : ''}
      <div class="acciones">
        <a class="btn btn-primario" href="https://www.google.com/maps/dir/?api=1&destination=${destino}" target="_blank" rel="noopener">${icono('ruta')}Cómo llegar</a>
        <a class="enlace-secundario" href="https://maps.apple.com/?daddr=${destino}" target="_blank" rel="noopener">Abrir en Apple Maps</a>
      </div>
      <ul class="datos">
        <li>${icono('pin')}<span>${esc(lugar)}${g.distancia !== null ? `<small>${km(g.distancia)} en línea recta</small>` : ''}</span></li>
        <li>${icono('reloj')}<span>${htmlApertura(g) || 'Horario no disponible'}<small>${esc(g.horario || '—')}</small></span></li>
      </ul>
      ${coste ? `<div class="coste">
        <h3>Coste real de ir y repostar</h3>
        <div><span>${prefs.litros} L × ${precioL(g.precio)} €</span><span class="num">${dinero(coste.repostaje)}</span></div>
        <div><span>Viaje de ida y vuelta (${coste.litrosViaje.toFixed(2).replace('.', ',')} L)</span><span class="num">${dinero(coste.viaje)}</span></div>
        <div class="total"><span>Total</span><span class="num">${dinero(coste.total)}</span></div>
      </div>` : ''}
    </div>`;

  contenedor.querySelector('[data-volver]').addEventListener('click', alVolver);
  contenedor.querySelector('[data-fav]').addEventListener('click', alFavorita);
  contenedor.querySelector('h2').focus({ preventScroll: true });
}
