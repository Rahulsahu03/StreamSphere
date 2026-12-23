FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/database/package*.json ./packages/database/
COPY apps/api/package*.json ./apps/api/
RUN npm ci
COPY packages ./packages
COPY apps/api ./apps/api
RUN npm run build --workspace=@streamsphere/shared && npm run build --workspace=@streamsphere/database && npm run build --workspace=@streamsphere/api

FROM node:22-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app ./
RUN mkdir -p /var/streamsphere/storage && chown -R appuser:appgroup /app /var/streamsphere/storage
USER appuser
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
