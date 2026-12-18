/**
 * Servidor de Zetago.
 * - Sirve la API en /api
 * - Sirve el frontend (PWA) desde /public
 * - Sirve Leaflet desde node_modules en /vendor/leaflet (sin depender de un CDN)
 */
const path = require('path');
const express = require('express');
const compression = require('compression');
const config = require('./config');
const cache = require('./services/cache');
const rutasGasolineras = require('./routes/gasolineras');

const app = express();
app.disable('x-powered-by');

// Comprime (gzip) HTML, CSS, JS y JSON: Leaflet pasa de ~150 KB a ~45 KB, la API ~4 veces menos
app.use(compression());

// Cabeceras básicas de seguridad
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});

app.use('/api', rutasGasolineras);

// Ruta /api desconocida → 404 en JSON (no el HTML del frontend)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'NO_ENCONTRADO', mensaje: 'Ruta de la API no encontrada.' });
});

app.use(
  '/vendor/leaflet',
  express.static(path.join(__dirname, '..', 'node_modules', 'leaflet', 'dist'), { maxAge: '30d', immutable: true })
);

app.use(
  express.static(path.join(__dirname, '..', 'public'), {
    setHeaders(res, ruta) {
      // El service worker y el manifest no se deben cachear para que las actualizaciones lleguen
      if (ruta.endsWith('sw.js') || ruta.endsWith('manifest.json')) {
        res.set('Cache-Control', 'no-cache');
      } else if (ruta.includes(`${path.sep}icons${path.sep}`)) {
        res.set('Cache-Control', 'public, max-age=604800'); // iconos: una semana
      }
      // HTML, CSS y JS: se revalidan con ETag (respuesta 304 vacía si no han cambiado)
    },
  })
);

// Errores no controlados
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error('[servidor]', err);
  res.status(500).json({ error: 'ERROR_INTERNO', mensaje: 'Error interno del servidor.' });
});

function arrancar() {
  // Primero escuchamos, para que la app cargue aunque el MITECO tarde o esté caído
  app.listen(config.PUERTO, () => {
    console.log(`Zetago escuchando en http://localhost:${config.PUERTO}`);
  });
  cache.iniciar().catch((err) => console.error('[cache] Error al iniciar:', err));
}

if (require.main === module) {
  arrancar();
}

module.exports = { app };
