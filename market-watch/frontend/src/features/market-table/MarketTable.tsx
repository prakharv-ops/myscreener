import { type UIEvent, useCallback, useState } from 'react';
import styles from './MarketTable.module.css';
import { nextSort, type Sort, type SortKey } from './sort.ts';
import { StockRow } from './StockRow.tsx';
import { TableHeader } from './TableHeader.tsx';
import { useRowOrder } from './use-row-order.ts';

interface MarketTableProps {
  /** In the order they were selected. */
  symbols: readonly string[];
  companies: ReadonlyMap<string, string>;
}

/** Toggles the shadow beside the fixed columns directly on the DOM: scrolling must not re-render React. */
function markScrolled({ currentTarget }: UIEvent<HTMLDivElement>) {
  currentTarget.toggleAttribute('data-scrolled', currentTarget.scrollLeft > 0);
}

export function MarketTable({ symbols, companies }: MarketTableProps) {
  const [sort, setSort] = useState<Sort | null>(null);
  const changeSort = useCallback((key: SortKey) => setSort((current) => nextSort(current, key)), []);
  const order = useRowOrder(symbols, sort);

  if (symbols.length === 0) {
    return <p className={styles.empty}>No stocks selected. Pick a few above to start watching them.</p>;
  }
  return (
    <div className={styles.scroller} onScroll={markScrolled} tabIndex={0} role="region" aria-label="Market prices, scrollable">
      <table className={styles.table}>
        <TableHeader sort={sort} onSort={changeSort} />
        <tbody>
          {order.map((symbol) => (
            <StockRow key={symbol} symbol={symbol} company={companies.get(symbol) ?? ''} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
