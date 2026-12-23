FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/database/package*.json ./packages/database/
COPY apps/worker/package*.json ./apps/worker/
RUN npm ci
COPY packages ./packages
COPY apps/worker ./apps/worker
RUN npm run build --workspace=@streamsphere/shared && npm run build --workspace=@streamsphere/database && npm run build --workspace=@streamsphere/worker

FROM node:22-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app ./
USER appuser
CMD ["node", "apps/worker/dist/index.js"]
