import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const backend = process.env.BACKEND_URL ?? 'http://localhost:4100';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/', // set when the app is served under a path, e.g. /market-watch/
  plugins: [react()],
  css: { postcss: {} }, // don't pick up a PostCSS config from a parent folder
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/ws': { target: backend, ws: true },
    },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
});
