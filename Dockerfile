# =============================================================================
# Stage 1: Build API
# =============================================================================
FROM node:20-alpine AS api-builder
WORKDIR /app

# Install build deps
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Copy source and build
COPY tsconfig.json ./
COPY tsup.config.ts ./
COPY src ./src
RUN npx prisma generate
RUN npm run build

# =============================================================================
# Stage 2: Build React client
# =============================================================================
FROM node:20-alpine AS client-builder
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# =============================================================================
# Stage 3: Production runner
# =============================================================================
FROM node:20-alpine AS runner
WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S appgroup && adduser -S appuser -u 1001 -G appgroup

# Install production deps only
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force

# Copy compiled output and static assets
COPY --from=api-builder /app/dist ./dist
COPY --from=client-builder /app/client/dist ./public

# Create uploads directory and assign ownership
RUN mkdir -p /app/uploads && chown -R appuser:appgroup /app

USER appuser

EXPOSE 4004

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4004/health || exit 1

CMD ["node", "dist/index.js"]
