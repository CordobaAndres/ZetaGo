# ⛽ zetago

**Encuentra la gasolinera más barata de Zaragoza, y decide si te compensa ir hasta ella.**

Aplicación web instalable en el móvil (PWA) que usa los precios oficiales del Ministerio para la
Transición Ecológica (MITECO), actualizados cada 30 minutos, y los pone sobre un mapa.

<p align="center">
  <img src="docs/img/escritorio.png" alt="zetago en el ordenador: lista de gasolineras a la izquierda y mapa con los precios a la derecha" width="100%">
</p>

<p align="center">
  <img src="docs/img/movil-mapa.png" alt="Mapa en el móvil con la hoja de resultados asomada" width="32%">
  <img src="docs/img/movil-lista.png" alt="Lista de gasolineras desplegada" width="32%">
  <img src="docs/img/movil-ficha.png" alt="Ficha de una gasolinera con el coste real de ir y repostar" width="32%">
</p>

---

## La idea

Los precios de los carburantes cambian mucho de una gasolinera a otra, incluso dentro de la misma ciudad.
En los datos oficiales del 18 de diciembre de 2026, la gasolina 95 costaba entre **1,226 €** y **1,549 €** por litro
dentro de un radio de 5 km del centro de Zaragoza: **32 céntimos de diferencia, unos 13 € en un depósito de 40 litros**.

Pero la gasolinera más barata no siempre es la que más compensa: si está al otro lado de la ciudad, el combustible que
gastas yendo y volviendo se come parte del ahorro. zetago responde a las dos preguntas a la vez:

1. **¿Dónde está más barato?** Un mapa con todos los precios a la vista y la más barata destacada en dorado.
2. **¿Me compensa ir?** El orden «Mejor opción» calcula el **coste real**: lo que pagas al repostar más lo que
   gastas en el viaje de ida y vuelta, según tu consumo y los litros que vayas a echar.

## Qué hace

- **Mapa a pantalla completa** (Leaflet, estilo minimalista) con el precio sobre cada gasolinera. La más barata va en
  **dorado** con una medalla, y el resto en un degradado natural **verde → naranja → rojo** según su posición en el ranking.
- **Hoja deslizable** pensada para usar con una mano: asomada por abajo al abrir la app, un toque la despliega hasta
  el selector de combustible y arrastrar hacia abajo la esconde. En el ordenador es un panel lateral.
- **Tres órdenes:** más barata, más cerca y mejor opción (coste real incluyendo el viaje).
- **Combustibles:** Gasolina 95, Gasolina 98, Diésel y Diésel premium.
- **Ubicación** por GPS o escribiendo una dirección, un barrio o un municipio.
- **Filtros:** radio (2, 5, 10 o 20 km), solo abiertas ahora, solo 24 horas, marca y favoritas.
- **Ficha de cada gasolinera:** precio, horario con «abierta ahora», ahorro frente a la media de la zona, desglose
  del coste real y botón **Cómo llegar** (Google Maps o Apple Maps).
- **Modo noche** por defecto (pensado para el coche) y **modo día**.
- **Funciona sin conexión** con los últimos precios guardados, y se instala como una app.

## Decisiones de diseño

- **El móvil nunca habla con el Ministerio.** Su API no admite peticiones desde el navegador (CORS), a veces se cae y
  es lenta. Un pequeño servidor Express descarga los datos, los limpia, los guarda en memoria y en disco, y los sirve ya
  filtrados por distancia.
- **Aguanta las caídas del Ministerio.** Si la API falla, o responde con la lista vacía, el servidor sigue sirviendo la
  última copia buena y la app avisa con la fecha de los precios. Esto no es teoría: mientras se escribía este README la
  API del Ministerio empezó a devolver cero estaciones y la app siguió funcionando con la última copia, avisando de la fecha de esos precios.
- **Colores por ranking, no por valor.** Colorear según la distancia al precio mínimo y máximo hace que una sola gasolinera
  muy barata deje a todas las demás en rojo. Repartir el degradado por posición en el ranking lo mantiene útil siempre.
- **Sin framework ni paso de compilación en el frontend.** JavaScript con módulos ES, un CSS y Leaflet servido desde
  `node_modules`. Es pequeño, rápido de cargar y se entiende de un vistazo.
- **Rápido incluso con muchos puntos.** Respuestas comprimidas (Brotli/gzip), puntos del mapa dibujados en un único
  lienzo (`canvas`) y etiquetas de precio que se colocan sin solaparse.
- **Privacidad por defecto.** No hay cuentas ni analítica. Los ajustes y las favoritas se guardan solo en el dispositivo.

## Tecnologías

**Backend:** Node.js · Express · `compression` · API REST del MITECO · Photon / Nominatim (geocodificación)
**Frontend:** HTML · CSS · JavaScript (módulos ES) · Leaflet · Service Worker · Web App Manifest
**Calidad y despliegue:** `node:test` · GitHub Actions · Docker · Caddy (HTTPS automático)

## Estado y siguientes pasos

Ahora mismo cubre la **provincia de Zaragoza**. La API del Ministerio publica toda España, así que ampliarlo es
viable: bastaría con hacer configurable el filtro de provincia, ampliar el buscador de direcciones y quitar el
límite de distancia que hoy lleva al centro de Zaragoza a quien esté lejos. Otras ideas pendientes: límite de
peticiones en el buscador de direcciones y avisos cuando baje el precio de una gasolinera favorita.

> Datos: MITECO — [Precios de carburantes](https://geoportalgasolineras.es/)

---

## Requisitos

- [Node.js](https://nodejs.org/) **18 o superior** (probado con Node 26).
- Conexión a internet (para descargar los precios).

## Ejecutar en local

```bash
# 1. Instalar dependencias
npm install

# 2. Arrancar el servidor
npm start
```

Abre **http://localhost:3000** en el navegador.

La primera vez el servidor tarda unos segundos en descargar los precios del Ministerio.
Después guarda una copia en `server/data/cache.json`, así que los siguientes arranques son inmediatos
y la app sigue funcionando aunque la API del Ministerio esté caída.

Otros comandos:

| Comando          | Qué hace                                                    |
|------------------|-------------------------------------------------------------|
| `npm run demo`   | Arranca con gasolineras y precios **inventados** (lo indica en pantalla), para probar sin la API del MITECO. |
| `npm run dev`    | Arranca el servidor y lo reinicia al cambiar el código.     |
| `npm test`       | Ejecuta las pruebas (horarios, distancias y coste real).    |
| `npm run iconos` | Regenera los iconos PNG de la PWA.                          |

Variables de entorno opcionales:

| Variable                | Por defecto               | Descripción                               |
|-------------------------|---------------------------|-------------------------------------------|
| `PORT`                  | `3000`                    | Puerto del servidor.                      |
| `INTERVALO_REFRESCO_MS` | `1800000` (30 min)        | Cada cuánto se descargan precios nuevos.  |
| `ARCHIVO_CACHE`         | `server/data/cache.json`  | Dónde se guarda la última copia buena.    |

### Probarlo en el móvil

El GPS del navegador **solo funciona con HTTPS** (o en `localhost`). Si abres la app en el móvil
con la IP de tu ordenador (`http://192.168.x.x:3000`) la ubicación no funcionará, pero podrás
escribir una dirección. Para probar el GPS en el móvil, despliégala (ver abajo) o usa un túnel
HTTPS, por ejemplo:

```bash
npx localtunnel --port 3000
```

### Instalarla en el móvil

- **Android (Chrome):** menú ⋮ → *Instalar aplicación* / *Añadir a pantalla de inicio*.
- **iPhone (Safari):** botón Compartir → *Añadir a pantalla de inicio*.

---

## Desplegar gratis

La app es un único servidor Node que sirve la API y la web, así que se despliega en un solo servicio.

### Opción recomendada: Render (gratis)

1. Sube el proyecto a un repositorio de GitHub.
2. Entra en [render.com](https://render.com) → **New → Web Service** → conecta el repositorio.
3. Configura:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
4. Pulsa **Create Web Service**. En unos minutos tendrás una URL `https://zetago-xxxx.onrender.com`
   con HTTPS (el GPS y la instalación como app funcionarán).

Notas del plan gratuito de Render:
- El servicio **se duerme tras 15 minutos sin visitas** y la primera petición tarda ~30-50 s en despertar.
  Al despertar, el servidor descarga precios nuevos.
- El disco no es persistente: la copia `cache.json` se pierde al reiniciar o redesplegar
  (la caché en memoria sigue funcionando mientras el servicio está despierto).
- Si quieres evitar que se duerma, puedes programar una visita periódica a `/api/estado`
  con un servicio gratuito como [cron-job.org](https://cron-job.org) (cada 10-14 minutos).

### Mapa en producción (Stadia Maps / OpenStreetMap)

En **`localhost`** el mapa usa el estilo minimalista **Alidade Smooth** de [Stadia Maps](https://stadiamaps.com/),
que funciona sin configurar nada. En cualquier otro dominio o IP, Stadia exige registrarlo y, si no está
registrado, responde con una imagen de error («Invalid authentication»). Por eso, **fuera de `localhost`
la app usa directamente OpenStreetMap** con un filtro oscuro (o gris en el modo día).

Si quieres el estilo de Stadia en tu dominio:

1. Crea una cuenta gratuita en [client.stadiamaps.com](https://client.stadiamaps.com/signup/)
   (el plan gratuito es para uso no comercial).
2. Crea una *property* y añade tu dominio en **Authentication → Domains** (no admite IPs).
3. En `public/js/mapa.js`, añade tu dominio a la lista `STADIA_PERMITIDO`.

> CARTO (Dark Matter/Positron), que es la alternativa habitual, exige ahora clave de API,
> por eso no se usa.

### Alternativa: Railway

1. Entra en [railway.app](https://railway.app) → **New Project → Deploy from GitHub repo**.
2. Railway detecta Node y usa `npm start` automáticamente.
3. En **Settings → Networking**, pulsa **Generate Domain** para obtener la URL pública con HTTPS.

Railway ofrece un crédito gratuito mensual limitado; revisa sus condiciones actuales.

### ¿Y Vercel?

Vercel está pensado para funciones *serverless* que se apagan entre peticiones, así que no encaja
bien con el refresco cada 30 minutos ni con la caché en memoria. Por eso se recomienda Render o Railway.

### En tu propio servidor con Docker

El proyecto incluye un `Dockerfile` y un `docker-compose.yml` en [`deploy/`](deploy/). En un servidor con Docker y Docker Compose:

```bash
git clone <url-de-tu-repositorio> zetago && cd zetago
docker compose -f deploy/docker-compose.yml up -d --build     # escucha en http://IP-DEL-SERVIDOR:3000
```

La copia de precios se guarda en un volumen (`zetago-data`), así que sobrevive a reinicios y actualizaciones.
Para actualizar: `git pull` y repetir el comando anterior.

**Con dominio y HTTPS** (necesario para el GPS y para instalar la app en el móvil), lo más cómodo es poner
[Caddy](https://caddyserver.com/) delante, que obtiene y renueva solo el certificado de Let's Encrypt y sirve
varios proyectos en subdominios distintos. En la carpeta [`deploy/`](deploy/) tienes un ejemplo:

1. Crea en tu DNS un registro **A** (por ejemplo `zetago.tudominio.com`) apuntando a la IP del servidor.
2. `docker network create web`
3. Copia `deploy/Caddyfile.example` a `deploy/Caddyfile` y pon tu dominio.
4. `docker compose -f deploy/docker-compose.caddy.yml up -d`
5. Arranca zetago uniéndolo a la red `web` y sin publicar el puerto 3000:
   `docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.override.example.yml up -d --build`

Si usas Cloudflare como DNS, déjalo en «solo DNS» (nube gris) mientras Caddy obtiene el primer certificado.

---

## Cómo funciona

```
Móvil (PWA)  ──►  Servidor zetago (Express)  ──►  API REST del MITECO
                  · caché en memoria + archivo
                  · refresco cada 30 min
                  · filtra la provincia de Zaragoza (código 50)
```

El móvil **nunca llama directamente al Ministerio**: su API no permite peticiones desde el
navegador (CORS), a veces está caída y es lenta. El servidor descarga los datos, los guarda y los sirve
ya limpios. Si el Ministerio no responde, se sirven los últimos datos guardados y la app lo indica.

### API del servidor

| Ruta | Descripción |
|------|-------------|
| `GET /api/gasolineras?combustible=g95&lat=41.65&lon=-0.88&radio=5` | Gasolineras que venden ese combustible, con distancia y si están abiertas, ordenadas por precio. `lat`, `lon` y `radio` son opcionales. |
| `GET /api/combustibles` | Lista de combustibles (`g95`, `g98`, `diesel`, `dieselPremium`, `glp`). |
| `GET /api/estado` | Estado de la caché: número de estaciones, fecha de los datos y último error. |
| `GET /api/geocodificar?q=Delicias` | Busca una calle, dirección, barrio o municipio de la provincia. Usa [Photon](https://photon.komoot.io/) (OpenStreetMap, admite palabras a medias y abreviaturas como «pº») y, si falla, Nominatim. |

Ejemplo de respuesta de `/api/gasolineras` (abreviada):

```json
{
  "fuente": "Datos: MITECO",
  "fechaMiteco": "2026-12-03T16:30:00.000Z",
  "desdeCopia": false,
  "combustible": { "id": "g95", "nombre": "Gasolina 95" },
  "total": 54,
  "estadisticas": { "media": 1.512, "minimo": 1.389, "maximo": 1.639 },
  "marcas": ["BALLENOIL", "CEPSA", "REPSOL", "..."],
  "gasolineras": [
    {
      "id": "1234", "marca": "BALLENOIL", "direccion": "CALLE ...", "localidad": "ZARAGOZA",
      "lat": 41.65, "lon": -0.88, "horario": "L-D: 24H", "h24": true, "abierta": true,
      "precio": 1.389, "distancia": 2.31
    }
  ]
}
```

### «Mejor opción»

Ordena por el coste total de repostar, sumando el combustible gastado en ir y volver:

```
coste = precio × litros + (distancia × 2 × consumo / 100) × precio
```

Los litros y el consumo (L/100 km) se configuran en **Filtros**. La distancia es en línea recta,
así que el coste real del viaje será algo mayor.

### Campos usados de la API del MITECO

El mismo servicio está publicado en dos servidores; zetago los prueba en este orden:

1. `https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroProvincia/50`
2. `https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroProvincia/50`

(y, si ambos fallan, el listado completo de España de cada servidor, que se filtra por provincia).
El 3/12/2026 el segundo servidor devolvía `503 Service Unavailable` mientras el primero funcionaba.

Nombres **verificados con una respuesta real** el 3/12/2026 (240 estaciones en la provincia de Zaragoza):

| Campo del MITECO | Uso en zetago |
|------------------|---------------|
| `Fecha` | Fecha de actualización de los precios |
| `ListaEESSPrecio` | Lista de estaciones |
| `IDEESS` | Identificador de la estación |
| `Rótulo` | Marca |
| `Dirección`, `Localidad`, `Municipio`, `C.P.` | Dirección |
| `IDProvincia` | Filtro de la provincia de Zaragoza (`50`) |
| `Latitud`, `Longitud (WGS84)` | Coordenadas |
| `Horario` | Horario y «abierta ahora» |
| `Precio Gasolina 95 E5` | Gasolina 95 |
| `Precio Gasolina 98 E5` | Gasolina 98 |
| `Precio Gasoleo A` | Diésel |
| `Precio Gasoleo Premium` | Diésel premium |
| `Precio Gases licuados del petróleo` | GLP |

`server/services/normalizar.js` busca cada campo ignorando tildes, mayúsculas y espacios, y avisa en el log
si alguno no aparece en la respuesta.

Los precios y coordenadas vienen como texto con coma decimal (`"1,459"`) y se convierten a número.
Un precio vacío significa que la gasolinera no vende ese combustible.

---

## Estructura del proyecto

```
zetago/
├── server/
│   ├── index.js               # Servidor Express (API + archivos estáticos)
│   ├── config.js              # URLs, combustibles, intervalos
│   ├── routes/gasolineras.js  # Rutas /api/...
│   ├── services/
│   │   ├── miteco.js          # Descarga con reintentos y timeout
│   │   ├── normalizar.js      # Convierte la respuesta del MITECO a datos limpios
│   │   ├── cache.js           # Caché en memoria + archivo, refresco cada 30 min
│   │   └── geocodificador.js  # Búsqueda de direcciones (Nominatim)
│   └── utils/
│       ├── distancia.js       # Fórmula de Haversine
│       └── horario.js         # Interpreta horarios ("L-V: 06:00-22:00") y calcula si está abierta
├── public/                    # Frontend (PWA)
│   ├── index.html
│   ├── manifest.json
│   ├── package.json           # {"type": "module"}: los módulos de js/ se pueden probar desde Node
│   ├── sw.js                  # Service worker (offline)
│   ├── css/styles.css
│   ├── icons/
│   └── js/                    # app, api, hoja (deslizable), lista, mapa, ficha, filtros,
│                              # ubicación, iconos (SVG), formato y almacenamiento
├── scripts/generar-iconos.js
├── test/                      # Pruebas con node:test
├── deploy/                    # Dockerfile, docker-compose y ejemplo de Caddy (HTTPS y subdominios)
├── docs/img/                  # Capturas del README
└── .github/workflows/ci.yml   # Ejecuta los tests en GitHub Actions
```

## Errores contemplados

| Situación | Qué hace la app |
|-----------|-----------------|
| Sin conexión en el móvil | Muestra los últimos precios guardados en el dispositivo y lo avisa. |
| API del Ministerio caída | El servidor sirve la última copia guardada y la app avisa con la fecha de los datos. |
| GPS denegado o no disponible | Usa el centro de Zaragoza y ofrece escribir una dirección o barrio. |
| Sin resultados | Propone ampliar el radio o quitar filtros. |

## Licencia y atribución

Código bajo licencia MIT (ver [LICENSE](LICENSE)). Precios: © Ministerio para la Transición Ecológica y el Reto Demográfico.
Mapas: © Stadia Maps, © OpenMapTiles, © colaboradores de OpenStreetMap.
