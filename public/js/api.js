/** Llamadas al servidor de zetago. El móvil nunca habla con el MITECO directamente. */

function errorApi(codigo, mensaje) {
  const e = new Error(mensaje);
  e.codigo = codigo;
  return e;
}

async function pedir(url) {
  let res;
  try {
    res = await fetch(url);
  } catch {
    throw errorApi('SIN_CONEXION', 'Sin conexión a internet.');
  }
  if (!res.ok) {
    let cuerpo = {};
    try { cuerpo = await res.json(); } catch { /* respuesta no JSON */ }
    throw errorApi(cuerpo.error || 'ERROR', cuerpo.mensaje || `Error ${res.status} del servidor.`);
  }
  return res;
}

/** Gasolineras que venden `combustible` en un radio. `offline` indica datos guardados sin conexión. */
export async function obtenerGasolineras({ combustible, lat, lon, radio }) {
  const q = new URLSearchParams({ combustible, lat, lon, radio });
  const res = await pedir(`/api/gasolineras?${q}`);
  const datos = await res.json();
  datos.offline = res.headers.get('X-Zetago-Offline') === '1';
  return datos;
}

/** Busca una dirección, barrio o municipio de la provincia. */
export async function buscarDireccion(texto) {
  const res = await pedir(`/api/geocodificar?${new URLSearchParams({ q: texto })}`);
  return (await res.json()).resultados || [];
}
