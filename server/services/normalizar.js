/**
 * Convierte la respuesta cruda del MITECO en estaciones limpias.
 *
 * Estructura de la respuesta (JSON):
 *   { "Fecha": "03/12/2026 17:05:12", "ListaEESSPrecio": [ {...}, ... ],
 *     "Nota": "...", "ResultadoConsulta": "OK" }
 *
 * Cada estación trae los valores como texto y con coma decimal ("1,459").
 *
 * Para tolerar pequeños cambios en los nombres (tildes, mayúsculas, espacios),
 * los campos se buscan por una clave "simplificada". Si falta un campo esperado,
 * se avisa en el log una sola vez.
 */
const config = require('../config');
const { parsearHorario } = require('../utils/horario');

/** "Longitud (WGS84)" → "longitudwgs84"; "Rótulo" → "rotulo" */
function simplificar(nombre) {
  return String(nombre)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Campos que usamos (nombres tal y como los documenta el MITECO)
const CAMPOS = {
  id: 'IDEESS',
  marca: 'Rótulo',
  direccion: 'Dirección',
  municipio: 'Municipio',
  localidad: 'Localidad',
  provincia: 'Provincia',
  idProvincia: 'IDProvincia',
  cp: 'C.P.',
  latitud: 'Latitud',
  longitud: 'Longitud (WGS84)',
  horario: 'Horario',
};

const avisados = new Set();

/**
 * Crea un "lector" que, dado el primer registro, resuelve el nombre real de cada campo.
 * @param {object} muestra primer elemento de ListaEESSPrecio
 */
function crearLector(muestra) {
  const porClave = new Map(Object.keys(muestra).map((k) => [simplificar(k), k]));
  const resolver = (nombre) => {
    const real = porClave.get(simplificar(nombre));
    if (!real && !avisados.has(nombre)) {
      avisados.add(nombre);
      console.warn(`[normalizar] Campo "${nombre}" no encontrado en la respuesta del MITECO`);
    }
    return real;
  };
  const reales = {};
  for (const [clave, nombre] of Object.entries(CAMPOS)) reales[clave] = resolver(nombre);
  const precios = {};
  for (const [id, c] of Object.entries(config.COMBUSTIBLES)) precios[id] = resolver(c.campo);
  return { reales, precios };
}

/** "1,459" → 1.459; "" o texto no numérico → null */
function aNumero(texto) {
  if (texto === undefined || texto === null) return null;
  const limpio = String(texto).trim().replace(',', '.');
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

/** "AVENIDA CATALUÑA, 25" → "Avenida Cataluña, 25" (el MITECO lo da todo en mayúsculas). */
function capitalizar(texto) {
  return String(texto || '')
    .trim()
    .toLowerCase()
    .replace(/(^|[\s,.(/-])(\p{L})/gu, (m, sep, letra) => sep + letra.toUpperCase());
}

/**
 * Convierte la fecha del MITECO ("dd/mm/aaaa hh:mm:ss", hora de Madrid) a ISO (UTC).
 * @returns {string|null}
 */
function fechaMitecoAIso(texto) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(texto || ''));
  if (!m) return null;
  const [, d, mes, a, h, min, s = '0'] = m;
  // Se interpreta como UTC y se corrige con el desfase de Madrid en esa fecha
  const comoUtc = Date.UTC(+a, +mes - 1, +d, +h, +min, +s);
  const desfase = desfaseMadridMin(new Date(comoUtc));
  return new Date(comoUtc - desfase * 60000).toISOString();
}

/** Minutos de diferencia entre la hora de Madrid y UTC (60 en invierno, 120 en verano). */
function desfaseMadridMin(fecha) {
  const nombre = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', timeZoneName: 'shortOffset' })
    .formatToParts(fecha)
    .find((p) => p.type === 'timeZoneName').value; // "GMT+1" o "GMT+2"
  const m = /GMT([+-]\d+)(?::(\d+))?/.exec(nombre);
  return m ? Number(m[1]) * 60 + Math.sign(Number(m[1])) * Number(m[2] || 0) : 60;
}

/**
 * Normaliza la respuesta completa.
 * @param {object} crudo respuesta JSON del MITECO
 * @returns {{ estaciones: object[], fechaMiteco: string|null }}
 */
function normalizarRespuesta(crudo) {
  const lista = crudo.ListaEESSPrecio || [];
  const fechaMiteco = fechaMitecoAIso(crudo.Fecha) || new Date().toISOString();
  if (!lista.length) return { estaciones: [], fechaMiteco };

  const { reales: c, precios: cp } = crearLector(lista[0]);
  const estaciones = [];

  for (const r of lista) {
    // Solo provincia de Zaragoza (por si se usó el endpoint de toda España)
    if (c.idProvincia && String(r[c.idProvincia]).padStart(2, '0') !== config.ID_PROVINCIA) continue;

    const lat = aNumero(r[c.latitud]);
    const lon = aNumero(r[c.longitud]);
    if (lat === null || lon === null) continue; // sin coordenadas no se puede ubicar

    const precios = {};
    let vendeAlguno = false;
    for (const [id, campo] of Object.entries(cp)) {
      const p = campo ? aNumero(r[campo]) : null;
      precios[id] = p !== null && p > 0 ? p : null;
      if (precios[id] !== null) vendeAlguno = true;
    }
    if (!vendeAlguno) continue;

    const horario = String(r[c.horario] || '').trim();
    const horarioParseado = parsearHorario(horario);

    estaciones.push({
      id: String(r[c.id]),
      marca: String(r[c.marca] || 'Sin marca').trim().toUpperCase(),
      direccion: capitalizar(r[c.direccion]),
      municipio: capitalizar(r[c.municipio]),
      // "AGON" (localidad) y "Agón" (municipio) son lo mismo: preferimos el que lleva tildes
      localidad:
        simplificar(r[c.localidad] || '') === simplificar(r[c.municipio] || '')
          ? capitalizar(r[c.municipio])
          : capitalizar(r[c.localidad] || r[c.municipio]),
      cp: String(r[c.cp] || '').trim(),
      lat,
      lon,
      horario,
      h24: Boolean(horarioParseado?.h24),
      horarioParseado,
      precios,
    });
  }

  return { estaciones, fechaMiteco };
}

module.exports = { normalizarRespuesta, aNumero, fechaMitecoAIso, simplificar };
