import { formatCrore, formatPercent, formatPrice, formatSigned, formatVolume } from '../../market/format.ts';
import type { QuoteField } from '../../market/protocol.ts';

interface BaseColumn {
  /** Also the CSS modifier that gives the column its width (see MarketTable.module.css). */
  id: string;
  header: string;
  sticky?: boolean;
  sortable?: boolean;
}

export interface TextColumn extends BaseColumn {
  kind: 'symbol' | 'company' | 'spacer';
}

export interface QuoteColumn extends BaseColumn {
  kind: 'quote';
  field: QuoteField;
  format: (value: number) => string;
  /** `strong`: bold price that flashes when it moves. `trend`: green/red with an arrow. */
  tone?: 'strong' | 'trend';
}

export type Column = TextColumn | QuoteColumn;

const quote = (field: QuoteField, header: string, format: (value: number) => string, extra: Partial<QuoteColumn> = {}): QuoteColumn => ({
  kind: 'quote',
  id: field,
  field,
  header,
  format,
  ...extra,
});

/** Adding a column to the table means adding a line here and a width in the stylesheet. */
export const COLUMNS: readonly Column[] = [
  { kind: 'symbol', id: 'symbol', header: 'Symbol', sticky: true, sortable: true },
  { kind: 'company', id: 'company', header: 'Company', sticky: true },
  quote('ltp', 'LTP', formatPrice, { sticky: true, sortable: true, tone: 'strong' }),
  quote('changePct', 'Change %', formatPercent, { sortable: true, tone: 'trend' }),
  // The reference design has an empty, untitled column here. Kept for fidelity; hidden on phones.
  { kind: 'spacer', id: 'spacer', header: '' },
  quote('dayHigh', 'Day High', formatPrice),
  quote('dayLow', 'Day Low', formatPrice),
  quote('volume', 'Volume', formatVolume),
  quote('high52', '52W High', formatPrice),
  quote('low52', '52W Low', formatPrice),
  // Beyond the reference design: these make the horizontal scroll meaningful on large screens too.
  quote('open', 'Open', formatPrice),
  quote('prevClose', 'Prev. Close', formatPrice),
  quote('change', 'Change', formatSigned, { tone: 'trend' }),
  quote('avgPrice', 'Avg. Price', formatPrice),
  quote('turnover', 'Turnover', formatCrore),
];
