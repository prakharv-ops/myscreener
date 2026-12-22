# One image for both Railway services: the web app (default CMD: screener + Market Watch) and the daily refresh cron
# (start command `npm run refresh`). Dev dependencies stay installed because the refresh scripts run via tsx.
FROM node:24-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Market Watch (React + Vite client, NestJS server) has its own dependencies
COPY market-watch market-watch
RUN npm run build:market-watch && npm --prefix market-watch prune --omit=dev --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000
# Railway sets PORT
CMD ["node", "scripts/serve.mjs"]
