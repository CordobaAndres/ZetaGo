/**
 * Configuración central del servidor.
 * Los valores se pueden sobrescribir con variables de entorno.
 */
const path = require('path');

// El mismo servicio del Ministerio está publicado en dos servidores. El de serviciosmin
// funcionaba cuando sedeaplicaciones.minetur.gob.es devolvía 503 (3/12/2026), así que va primero.
const SERVIDORES_API = [
  'https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes',
  'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes',
];

module.exports = {
  PUERTO: Number(process.env.PORT) || 3000,

  // Modo demostración: datos inventados, sin llamar al MITECO (npm run demo)
  DEMO: process.env.DEMO === '1' || process.argv.includes('--demo'),

  // Código INE de la provincia de Zaragoza
  ID_PROVINCIA: '50',

  // URLs que se prueban en orden: primero el endpoint por provincia (más ligero) en cada
  // servidor y, como último recurso, el listado completo de España (se filtra después)
  URLS_DESCARGA: [
    ...SERVIDORES_API.map((b) => `${b}/EstacionesTerrestres/FiltroProvincia/50`),
    ...SERVIDORES_API.map((b) => `${b}/EstacionesTerrestres/`),
  ],

  // Cabeceras: la API devuelve XML si no se pide JSON y a veces corta conexiones sin User-Agent
  CABECERAS: {
    Accept: 'application/json',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  },

  // Refresco de datos cada 30 minutos
  INTERVALO_REFRESCO_MS: Number(process.env.INTERVALO_REFRESCO_MS) || 30 * 60 * 1000,
  TIMEOUT_MS: 90 * 1000,
  REINTENTOS: 3,

  // Copia en disco de la última respuesta buena
  ARCHIVO_CACHE: process.env.ARCHIVO_CACHE || path.join(__dirname, 'data', 'cache.json'),

  // Centro de Zaragoza (Plaza del Pilar), usado como ubicación por defecto
  CENTRO_ZARAGOZA: { lat: 41.6563, lon: -0.8787 },

  // Radios permitidos en km
  RADIOS: [2, 5, 10, 20],

  /**
   * Combustibles disponibles en la app.
   * "campo" es el nombre exacto del campo en la respuesta del MITECO
   * (verificado con una respuesta real; ver README).
   */
  COMBUSTIBLES: {
    g95: { nombre: 'Gasolina 95', campo: 'Precio Gasolina 95 E5' },
    g98: { nombre: 'Gasolina 98', campo: 'Precio Gasolina 98 E5' },
    diesel: { nombre: 'Diésel', campo: 'Precio Gasoleo A' },
    dieselPremium: { nombre: 'Diésel premium', campo: 'Precio Gasoleo Premium' },
    glp: { nombre: 'GLP', campo: 'Precio Gases licuados del petróleo' },
  },

  // Geocodificación (Nominatim / OpenStreetMap)
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org/search',
  // Nominatim exige un User-Agent que identifique la aplicación
  NOMINATIM_UA: 'Zetago/1.0 (PWA gasolineras Zaragoza)',
  // Caja aproximada de la provincia de Zaragoza: oeste, norte, este, sur
  VIEWBOX_ZARAGOZA: '-2.20,42.95,0.80,40.90',
};
