FROM node:22-bookworm-slim AS base

# Install native Stockfish chess engine (GPLv3) for fast server-side play & analysis
RUN apt-get update && apt-get install -y --no-install-recommends stockfish ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source
COPY . .

# Build Next.js production bundle
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Ensure data directory exists for SQLite fallback
RUN mkdir -p /app/data

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV STOCKFISH_PATH=/usr/games/stockfish

CMD ["npm", "run", "start"]
