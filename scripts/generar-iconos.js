/**
 * Genera los iconos PNG de la PWA sin dependencias externas
 * (rasterizado propio + codificación PNG con zlib).
 *
 * Uso: npm run iconos
 * Dibuja una gota de combustible amarilla sobre fondo casi negro.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const FONDO = [11, 12, 14]; // #0b0c0e
const GOTA = [255, 207, 51]; // #ffcf33
const SUB = 4; // supermuestreo 4x4 para suavizar bordes

/** ¿El punto (x, y) en coordenadas 0..1 está dentro de la gota? */
function enGota(x, y, escala) {
  // Coordenadas relativas al centro, escaladas
  const u = (x - 0.5) / escala + 0.5;
  const v = (y - 0.5) / escala + 0.5;
  const cx = 0.5, cy = 0.6, r = 0.25, puntaY = 0.15;
  if ((u - cx) ** 2 + (v - cy) ** 2 <= r * r) return true;
  // Cono desde la punta hasta los puntos tangentes del círculo
  const d = cy - puntaY;
  const yTang = cy - (r * r) / d;
  if (v >= puntaY && v <= yTang) {
    const anchoTang = r * Math.sqrt(1 - (r / d) ** 2);
    const ancho = (anchoTang * (v - puntaY)) / (yTang - puntaY);
    return Math.abs(u - cx) <= ancho;
  }
  return false;
}

/** ¿Dentro del cuadrado redondeado de fondo? */
function enFondo(x, y, radio) {
  if (radio === 0) return true;
  const dx = Math.max(radio - x, 0, x - (1 - radio));
  const dy = Math.max(radio - y, 0, y - (1 - radio));
  return dx * dx + dy * dy <= radio * radio;
}

/** Crea los píxeles RGBA del icono. */
function dibujar(tam, { radioFondo, escalaGota }) {
  const px = Buffer.alloc(tam * tam * 4);
  for (let j = 0; j < tam; j++) {
    for (let i = 0; i < tam; i++) {
      let cubre = 0, gota = 0;
      for (let sj = 0; sj < SUB; sj++) {
        for (let si = 0; si < SUB; si++) {
          const x = (i + (si + 0.5) / SUB) / tam;
          const y = (j + (sj + 0.5) / SUB) / tam;
          if (enFondo(x, y, radioFondo)) {
            cubre++;
            if (enGota(x, y, escalaGota)) gota++;
          }
        }
      }
      const total = SUB * SUB;
      const t = cubre ? gota / cubre : 0;
      const o = (j * tam + i) * 4;
      for (let c = 0; c < 3; c++) px[o + c] = Math.round(FONDO[c] * (1 - t) + GOTA[c] * t);
      px[o + 3] = Math.round((255 * cubre) / total);
    }
  }
  return px;
}

/* ---- Codificación PNG ---- */
const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloque(tipo, datos) {
  const longitud = Buffer.alloc(4);
  longitud.writeUInt32BE(datos.length);
  const tipoYDatos = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tipoYDatos));
  return Buffer.concat([longitud, tipoYDatos, crc]);
}
function png(tam, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tam, 0);
  ihdr.writeUInt32BE(tam, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  const filas = Buffer.alloc(tam * (tam * 4 + 1));
  for (let j = 0; j < tam; j++) {
    filas[j * (tam * 4 + 1)] = 0; // sin filtro
    rgba.copy(filas, j * (tam * 4 + 1) + 1, j * tam * 4, (j + 1) * tam * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque('IHDR', ihdr),
    bloque('IDAT', zlib.deflateSync(filas, { level: 9 })),
    bloque('IEND', Buffer.alloc(0)),
  ]);
}

const destino = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(destino, { recursive: true });

const iconos = [
  { archivo: 'icon-192.png', tam: 192, radioFondo: 0.22, escalaGota: 1 },
  { archivo: 'icon-512.png', tam: 512, radioFondo: 0.22, escalaGota: 1 },
  // Maskable: fondo completo y gota dentro de la "zona segura" (80 %)
  { archivo: 'icon-maskable-512.png', tam: 512, radioFondo: 0, escalaGota: 0.75 },
];
for (const ic of iconos) {
  fs.writeFileSync(path.join(destino, ic.archivo), png(ic.tam, dibujar(ic.tam, ic)));
  console.log(`Generado ${ic.archivo}`);
}
