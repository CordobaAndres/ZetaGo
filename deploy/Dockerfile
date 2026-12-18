# zetago — imagen de producción
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=3000

# Dependencias primero para aprovechar la caché de capas
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY public ./public

# Carpeta de la copia de precios (se monta como volumen para que sobreviva a reinicios)
RUN mkdir -p /app/server/data && chown -R node:node /app/server/data
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/estado >/dev/null || exit 1

CMD ["node", "server/index.js"]
