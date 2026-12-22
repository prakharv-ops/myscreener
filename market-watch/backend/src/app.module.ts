import { type DynamicModule, Module } from '@nestjs/common';
import { MARKET_CONFIG, type MarketConfig } from './config/market.config.js';
import { MarketController } from './market/market.controller.js';
import { MarketEngineService } from './market/market-engine.service.js';
import { BroadcasterService } from './streaming/broadcaster.service.js';
import { HeartbeatService } from './streaming/heartbeat.service.js';
import { MarketGateway } from './streaming/market.gateway.js';
import { SubscriptionRegistry } from './streaming/subscription-registry.js';

@Module({})
export class AppModule {
  static register(config: MarketConfig): DynamicModule {
    return {
      module: AppModule,
      controllers: [MarketController],
      providers: [
        { provide: MARKET_CONFIG, useValue: config },
        MarketEngineService,
        SubscriptionRegistry,
        BroadcasterService,
        HeartbeatService,
        MarketGateway,
      ],
    };
  }
}
