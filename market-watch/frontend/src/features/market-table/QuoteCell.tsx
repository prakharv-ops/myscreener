import { memo, useEffect, useRef } from 'react';
import { DownIcon, UpIcon } from '../../components/icons.tsx';
import { useMarket, useQuoteField } from '../../market/hooks.ts';
import { countCellRender } from '../../perf/render-stats.ts';
import type { QuoteColumn } from './columns.ts';
import styles from './MarketTable.module.css';

interface QuoteCellProps {
  symbol: string;
  column: QuoteColumn;
}

/** The only part of the table that re-renders on a price change: one cell, for its own value. */
export const QuoteCell = memo(function QuoteCell({ symbol, column }: QuoteCellProps) {
  const text = useQuoteField(symbol, column.field, column.format);
  const cell = useRef<HTMLTableCellElement>(null);
  useEffect(countCellRender);
  usePriceFlash(cell, symbol, column, text);

  const trend = column.tone === 'trend' && text ? (text.startsWith('+') ? 'up' : text.startsWith('-') ? 'down' : undefined) : undefined;
  return (
    <td
      ref={cell}
      data-column={column.id}
      data-trend={trend}
      className={`${styles.cell} ${styles[column.id]} ${column.sticky ? styles.sticky : ''} ${column.tone ? styles[column.tone] : ''}`}
    >
      {trend === 'up' && <UpIcon />}
      {trend === 'down' && <DownIcon />}
      {text ?? <span className={styles.placeholder} aria-label="Loading" />}
    </td>
  );
});

/** Tints a price green or red for a moment. Uses the Web Animations API, so it needs no state and no extra render. */
function usePriceFlash(cell: React.RefObject<HTMLTableCellElement | null>, symbol: string, column: QuoteColumn, text: string | undefined) {
  const { quotes } = useMarket();
  const previous = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (column.tone !== 'strong') return;
    const price = quotes.get(symbol, column.field); // read, not subscribed: `text` already tells us when to look
    const before = previous.current;
    previous.current = price;
    if (before === undefined || price === undefined || before === price) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const color = price > before ? 'var(--color-flash-up)' : 'var(--color-flash-down)';
    cell.current?.animate?.([{ boxShadow: `inset 0 0 0 100px ${color}` }, { boxShadow: 'inset 0 0 0 100px transparent' }], { duration: 600, easing: 'ease-out' });
  }, [cell, quotes, symbol, column, text]);
}
