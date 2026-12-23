FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/web/package*.json ./apps/web/
RUN npm ci
COPY packages/shared ./packages/shared
COPY apps/web ./apps/web
RUN npm run build --workspace=@streamsphere/shared && npm run build --workspace=@streamsphere/web

FROM node:22-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app ./
USER appuser
EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=@streamsphere/web"]
