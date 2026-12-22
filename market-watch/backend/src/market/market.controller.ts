import { BadRequestException, Body, Controller, ForbiddenException, Get, Inject, Patch } from '@nestjs/common';
import type { SimulationStatus, StockInfo } from '../../../shared/protocol.js';
import { LIMITS, MARKET_CONFIG, type MarketConfig } from '../config/market.config.js';
import { SubscriptionRegistry } from '../streaming/subscription-registry.js';
import { MarketEngineService } from './market-engine.service.js';

@Controller('api')
export class MarketController {
  constructor(
    private readonly engine: MarketEngineService,
    private readonly registry: SubscriptionRegistry,
    @Inject(MARKET_CONFIG) private readonly config: MarketConfig,
  ) {}

  @Get('health')
  health() {
    return { ok: true };
  }

  /** Reference data for the stock picker. */
  @Get('stocks')
  stocks(): readonly StockInfo[] {
    return this.engine.getStocks();
  }

  @Get('simulation')
  status(): SimulationStatus {
    return {
      ...this.engine.getState(),
      clients: this.registry.clientCount,
      watchedSymbols: this.registry.watchedSymbolCount,
      runtimeConfigEnabled: this.config.allowRuntimeConfig,
    };
  }

  /** Change speed without a restart. Affects every connected user, so it is off by default in production. */
  @Patch('simulation')
  configure(@Body() body: unknown): SimulationStatus {
    if (!this.config.allowRuntimeConfig) throw new ForbiddenException('Runtime configuration is disabled');
    const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
    this.engine.configure({
      tickIntervalMs: readNumber(input, 'tickIntervalMs', true),
      updateRatio: readNumber(input, 'updateRatio', false),
    });
    return this.status();
  }
}

function readNumber(input: Record<string, unknown>, name: 'tickIntervalMs' | 'updateRatio', integer: boolean): number | undefined {
  const value = input[name];
  if (value === undefined) return undefined;
  const { min, max } = LIMITS[name];
  if (typeof value !== 'number' || !(value >= min && value <= max) || (integer && !Number.isInteger(value))) {
    throw new BadRequestException(`${name} must be ${integer ? 'an integer' : 'a number'} between ${min} and ${max}`);
  }
  return value;
}
