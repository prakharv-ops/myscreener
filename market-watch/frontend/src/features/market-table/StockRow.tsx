import { memo } from 'react';
import { COLUMNS } from './columns.ts';
import styles from './MarketTable.module.css';
import { QuoteCell } from './QuoteCell.tsx';

interface StockRowProps {
  symbol: string;
  company: string;
}

/** Renders once per stock. Price changes go straight to the cells; adding or removing other stocks skips it. */
export const StockRow = memo(function StockRow({ symbol, company }: StockRowProps) {
  return (
    <tr data-symbol={symbol}>
      {COLUMNS.map((column) => {
        switch (column.kind) {
          case 'symbol':
            return <th key={column.id} scope="row" className={`${styles.cell} ${styles.symbol} ${styles.sticky}`}>{symbol}</th>;
          case 'company':
            return <td key={column.id} className={`${styles.cell} ${styles.company} ${styles.sticky}`}><span>{company}</span></td>;
          case 'spacer':
            return <td key={column.id} aria-hidden="true" className={`${styles.cell} ${styles.spacer}`} />;
          case 'quote':
            return <QuoteCell key={column.id} symbol={symbol} column={column} />;
        }
      })}
    </tr>
  );
});
