# --- Étape 1 : compilation de l'interface ---
FROM node:20-alpine AS web
WORKDIR /app/web
COPY web/package.json ./
RUN npm install
COPY web/ ./
RUN npm run build

# --- Étape 2 : serveur ---
FROM node:20-alpine
RUN apk add --no-cache python3 make g++ ffmpeg yt-dlp
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server/ ./server/
COPY --from=web /app/web/dist ./web-dist
ENV NODE_ENV=production DATA_DIR=/data PORT=8080
VOLUME /data
EXPOSE 8080
CMD ["node", "server/index.js"]
