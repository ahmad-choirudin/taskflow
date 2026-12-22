FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm install
COPY frontend ./
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm install --omit=dev
COPY backend/src ./src
COPY --from=web /web/dist ./public
ENV NODE_ENV=production STATIC_DIR=/app/public PORT=3000
USER node
CMD ["node_modules/.bin/tsx", "src/server.ts"]
