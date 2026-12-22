import { describe, expect, it } from 'vitest';
import { SubscriptionRegistry } from '../src/streaming/subscription-registry.js';

const setup = () => {
  const registry = new SubscriptionRegistry<{ name: string }>();
  const [a, b] = [{ name: 'a' }, { name: 'b' }];
  registry.addClient(a);
  registry.addClient(b);
  return { registry, a, b };
};

describe('SubscriptionRegistry', () => {
  it("never lets one client's changes touch another's", () => {
    const { registry, a, b } = setup();
    registry.subscribe(a, ['TCS', 'INFY']);
    registry.subscribe(b, ['TCS']);
    registry.unsubscribe(a, ['TCS']);
    expect([...registry.symbolsOf(a)]).toEqual(['INFY']);
    expect([...registry.symbolsOf(b)]).toEqual(['TCS']);
    expect([...registry.watchersOf('TCS')!]).toEqual([b]);
  });

  it('reports only newly added symbols', () => {
    const { registry, a } = setup();
    expect(registry.subscribe(a, ['TCS', 'INFY'])).toEqual(['TCS', 'INFY']);
    expect(registry.subscribe(a, ['TCS', 'SBIN'])).toEqual(['SBIN']);
  });

  it('forgets everything about a client that leaves', () => {
    const { registry, a, b } = setup();
    registry.subscribe(a, ['TCS', 'INFY']);
    registry.subscribe(b, ['TCS']);
    registry.removeClient(a);
    expect(registry.clientCount).toBe(1);
    expect(registry.watchedSymbolCount).toBe(1);
    expect(registry.watchersOf('INFY')).toBeUndefined();
    expect(registry.subscribe(a, ['TCS'])).toEqual([]); // not connected any more
  });
});
