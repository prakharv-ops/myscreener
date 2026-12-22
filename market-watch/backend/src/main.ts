import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { loadMarketConfig } from './config/market.config.js';
import { createApp } from './create-app.js';

const config = loadMarketConfig();
const app = await createApp(config);
await app.listen(config.port);
new Logger('Bootstrap').log(`Listening on http://localhost:${config.port} (WebSocket at /ws)`);
