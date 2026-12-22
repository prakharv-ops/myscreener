import { useEffect, useMemo } from 'react';
import { MarketTable } from '../features/market-table/MarketTable.tsx';
import { COLUMNS } from '../features/market-table/columns.ts';
import { StockSelect } from '../features/stock-select/StockSelect.tsx';
import { useWatchlist } from '../features/stock-select/use-watchlist.ts';
import { MarketContext, useStocks } from '../market/hooks.ts';
import type { MarketClient } from '../market/market-client.ts';
import { statsEnabled } from '../perf/render-stats.ts';
import { StatsPanel } from '../perf/StatsPanel.tsx';
import styles from './App.module.css';
import { AppHeader } from './AppHeader.tsx';

const LIVE_COLUMNS = COLUMNS.filter((column) => column.kind === 'quote').length;

export function App({ client }: { client: MarketClient }) {
  return (
    <MarketContext value={client}>
      <MarketWatchScreen client={client} />
    </MarketContext>
  );
}

function MarketWatchScreen({ client }: { client: MarketClient }) {
  const { stocks, failed } = useStocks();
  const [symbols, setSymbols] = useWatchlist();
  const companies = useMemo(() => new Map(stocks.map((s) => [s.symbol, s.company])), [stocks]);

  useEffect(() => client.watch(symbols), [client, symbols]);

  return (
    <main className={styles.card}>
      <AppHeader />
      <StockSelect stocks={stocks} selected={symbols} onChange={setSymbols} failed={failed} />
      <MarketTable symbols={symbols} companies={companies} />
      {statsEnabled && <StatsPanel cells={symbols.length * LIVE_COLUMNS} />}
    </main>
  );
}
