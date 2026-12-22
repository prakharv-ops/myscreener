import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { WsAdapter } from '@nestjs/platform-ws';
import { AppModule } from './app.module.js';
import type { MarketConfig } from './config/market.config.js';

const CLIENT_BUILD = fileURLToPath(new URL('../../frontend/dist', import.meta.url));

/** Shared by main.ts and the tests, so tests run the real application. */
export async function createApp(config: MarketConfig, options: { quiet?: boolean } = {}): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config), {
    logger: options.quiet ? ['error', 'warn'] : ['log', 'error', 'warn'],
  });
  app.useWebSocketAdapter(new WsAdapter(app));
  app.enableShutdownHooks();
  // After `npm run build` one process serves everything; in development Vite serves the client.
  if (existsSync(CLIENT_BUILD)) app.useStaticAssets(CLIENT_BUILD);
  return app;
}
