/**
 * Interpretación de los horarios del MITECO.
 *
 * Formatos habituales en el campo "Horario":
 *   "L-D: 24H"
 *   "L-D: 06:00-22:00"
 *   "L-V: 06:00-22:00; S: 07:00-15:00"
 *   "L-S: 07:00-14:00 y 16:00-21:00; D: 08:00-14:00"
 *   "L: 06:00-22:00; M-D: 07:00-23:00"
 *   "L-V: 22:00-06:00"         (franja que cruza la medianoche)
 *
 * Si no se puede interpretar, "abierta" vale null (desconocido).
 */

// Letras de día del MITECO → índice (0 = lunes ... 6 = domingo)
const DIAS = { L: 0, M: 1, X: 2, J: 3, V: 4, S: 5, D: 6 };

/** Convierte "HH:MM" a minutos desde medianoche. */
function aMinutos(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Expande "L-V" a [0,1,2,3,4], "S" a [5], "L-D" a [0..6], "V-L" (cíclico) a [4,5,6,0]. */
function expandirDias(texto) {
  const partes = texto.split('-').map((s) => s.trim());
  if (partes.length === 1) {
    return DIAS[partes[0]] !== undefined ? [DIAS[partes[0]]] : [];
  }
  const ini = DIAS[partes[0]];
  const fin = DIAS[partes[1]];
  if (ini === undefined || fin === undefined) return [];
  const dias = [];
  for (let d = ini; ; d = (d + 1) % 7) {
    dias.push(d);
    if (d === fin || dias.length > 7) break;
  }
  return dias;
}

/**
 * Convierte el texto del horario a una estructura:
 * { h24: boolean, reglas: [{ dias: number[], franjas: [{ ini, fin }] }] }
 * Devuelve null si el formato no se reconoce.
 */
function parsearHorario(texto) {
  if (!texto || typeof texto !== 'string') return null;
  const reglas = [];
  // Los bloques se separan por ";"
  for (const bloque of texto.split(';')) {
    const limpio = bloque.trim();
    if (!limpio) continue;
    const m = limpio.match(/^([LMXJVSD](?:\s*-\s*[LMXJVSD])?)\s*:\s*(.+)$/i);
    if (!m) return null;
    const dias = expandirDias(m[1].toUpperCase().replace(/\s/g, ''));
    if (!dias.length) return null;
    const resto = m[2].trim().toUpperCase();
    let franjas;
    if (resto.startsWith('24H')) {
      franjas = [{ ini: 0, fin: 24 * 60 }];
    } else {
      franjas = [];
      // Puede haber varias franjas: "07:00-14:00 y 16:00-21:00"
      const re = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g;
      let f;
      while ((f = re.exec(resto)) !== null) {
        franjas.push({ ini: aMinutos(f[1]), fin: aMinutos(f[2]) });
      }
      if (!franjas.length) return null;
    }
    reglas.push({ dias, franjas });
  }
  if (!reglas.length) return null;

  // Es 24 horas si los 7 días tienen la franja completa
  const diasCompletos = new Set();
  for (const r of reglas) {
    if (r.franjas.some((f) => f.ini === 0 && (f.fin === 24 * 60 || f.fin === 23 * 60 + 59))) {
      r.dias.forEach((d) => diasCompletos.add(d));
    }
  }
  return { h24: diasCompletos.size === 7, reglas };
}

/**
 * Día de la semana (0 = lunes) y minutos actuales en hora de Madrid,
 * independientemente de la zona horaria del servidor.
 */
function ahoraEnMadrid(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(fecha);
  const val = (t) => partes.find((p) => p.type === t).value;
  const nombres = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hora = Number(val('hour')) % 24; // algunos motores devuelven "24" a medianoche
  return { dia: nombres.indexOf(val('weekday')), minutos: hora * 60 + Number(val('minute')) };
}

/**
 * ¿Está abierta en este momento?
 * @returns {boolean|null} null si el horario no se pudo interpretar
 */
function estaAbierta(horario, fecha = new Date()) {
  if (!horario) return null;
  if (horario.h24) return true;
  const { dia, minutos } = ahoraEnMadrid(fecha);
  const diaAnterior = (dia + 6) % 7;
  for (const regla of horario.reglas) {
    for (const f of regla.franjas) {
      if (f.ini <= f.fin) {
        // Franja normal dentro del mismo día
        if (regla.dias.includes(dia) && minutos >= f.ini && minutos < f.fin) return true;
      } else {
        // Franja que cruza la medianoche (p. ej. 22:00-06:00)
        if (regla.dias.includes(dia) && minutos >= f.ini) return true;
        if (regla.dias.includes(diaAnterior) && minutos < f.fin) return true;
      }
    }
  }
  return false;
}

module.exports = { parsearHorario, estaAbierta, ahoraEnMadrid };
