export interface MarketConfig {
  port: number;
  stockCount: number;
  tickIntervalMs: number;
  updateRatio: number;
  maxBufferedBytes: number;
  heartbeatIntervalMs: number;
  allowRuntimeConfig: boolean;
}

/** DI token for the validated configuration. */
export const MARKET_CONFIG = Symbol('MARKET_CONFIG');

/** Accepted ranges, shared by the environment parser and the runtime-config endpoint. */
export const LIMITS = {
  tickIntervalMs: { min: 50, max: 60_000 },
  updateRatio: { min: 0, max: 1 },
  stockCount: { min: 1, max: 5_000 },
} as const;

type Env = Record<string, string | undefined>;

function numberFrom(env: Env, name: string, fallback: number, min: number, max: number, integer = true): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new Error(`${name} must be ${integer ? 'an integer' : 'a number'} between ${min} and ${max} (got "${raw}")`);
  }
  return value;
}

/** Fails fast at startup on invalid values instead of misbehaving later. */
export function loadMarketConfig(env: Env = process.env): MarketConfig {
  const { stockCount, tickIntervalMs, updateRatio } = LIMITS;
  return {
    port: numberFrom(env, 'PORT', 4100, 0, 65_535),
    stockCount: numberFrom(env, 'STOCK_COUNT', 50, stockCount.min, stockCount.max),
    tickIntervalMs: numberFrom(env, 'TICK_INTERVAL_MS', 500, tickIntervalMs.min, tickIntervalMs.max),
    updateRatio: numberFrom(env, 'UPDATE_RATIO', 0.5, updateRatio.min, updateRatio.max, false),
    maxBufferedBytes: numberFrom(env, 'MAX_BUFFERED_BYTES', 256 * 1024, 1_024, 64 * 1024 * 1024),
    heartbeatIntervalMs: numberFrom(env, 'HEARTBEAT_INTERVAL_MS', 30_000, 100, 600_000),
    allowRuntimeConfig: env.ALLOW_RUNTIME_CONFIG ? env.ALLOW_RUNTIME_CONFIG === 'true' : env.NODE_ENV !== 'production',
  };
}
