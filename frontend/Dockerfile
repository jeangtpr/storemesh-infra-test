# syntax=docker/dockerfile:1

# --- Stage 1: Build React SPA ---
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY index.html vite.config.js ./
COPY src ./src

RUN npm run build

# --- Stage 2: Serve static assets with unprivileged Nginx (non-root, port 3000) ---
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 3000
