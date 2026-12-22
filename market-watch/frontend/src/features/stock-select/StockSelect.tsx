import { type KeyboardEvent, memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CheckIcon, ChevronIcon, CloseIcon } from '../../components/icons.tsx';
import type { StockInfo } from '../../market/protocol.ts';
import styles from './StockSelect.module.css';

interface StockSelectProps {
  stocks: readonly StockInfo[];
  selected: readonly string[];
  onChange: (symbols: readonly string[]) => void;
  failed: boolean;
}

const VISIBLE_CHIPS = 3;

/** Multi-select with search. Keyboard: arrows move, Enter toggles, Escape closes. */
export const StockSelect = memo(function StockSelect({ stocks, selected, onChange, failed }: StockSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const toggleButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const chosen = useMemo(() => new Set(selected), [selected]);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? stocks.filter((s) => s.symbol.toLowerCase().includes(term) || s.company.toLowerCase().includes(term)) : stocks;
  }, [stocks, query]);

  const toggle = (symbol: string) => onChange(chosen.has(symbol) ? selected.filter((s) => s !== symbol) : [...selected, symbol]);
  const setOpenState = (next: boolean) => {
    setOpen(next);
    setQuery('');
    setActive(0);
  };

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, [open]);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const onSearchKey = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && matches.length > 0) setActive((active + step + matches.length) % matches.length);
    else if (event.key === 'Enter' && matches[active]) toggle(matches[active].symbol);
    else if (event.key === 'Escape') {
      setOpenState(false);
      toggleButton.current?.focus();
    } else return;
    event.preventDefault();
  };

  const hidden = selected.length - VISIBLE_CHIPS;
  return (
    <div className={styles.row} ref={root}>
      <span className={styles.label} id={`${id}-label`}>Select Stocks</span>
      <div className={styles.select}>
        <div className={styles.field} data-open={open || undefined}>
          {selected.slice(0, VISIBLE_CHIPS).map((symbol) => (
            <span key={symbol} className={styles.chip}>
              <span>{symbol}</span>
              <button type="button" aria-label={`Remove ${symbol}`} onClick={() => toggle(symbol)}><CloseIcon /></button>
            </span>
          ))}
          {hidden > 0 && <span className={`${styles.chip} ${styles.more}`}>+{hidden}</span>}
          {selected.length === 0 && <span className={styles.hint}>Choose stocks…</span>}
          {/* covers the whole field behind the chips, so any empty spot opens the list */}
          <button
            ref={toggleButton}
            type="button"
            className={styles.toggle}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-label={`Select stocks, ${selected.length} selected`}
            onClick={() => setOpenState(!open)}
          >
            <ChevronIcon />
          </button>
        </div>

        {open && (
          <div className={styles.panel}>
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-activedescendant={matches[active] ? `${id}-${matches[active].symbol}` : undefined}
              aria-label="Search stocks"
              placeholder="Search symbol or company"
              className={styles.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onSearchKey}
            />
            <div className={styles.actions}>
              <span>{selected.length} of {stocks.length} selected</span>
              <button type="button" onClick={() => onChange([...selected, ...matches.map((s) => s.symbol).filter((s) => !chosen.has(s))])}>
                Select {query ? 'matches' : 'all'}
              </button>
              <button type="button" onClick={() => onChange([])}>Clear</button>
            </div>
            <ul ref={list} id={`${id}-list`} role="listbox" aria-multiselectable="true" aria-labelledby={`${id}-label`} className={styles.list}>
              {matches.map(({ symbol, company }, index) => (
                <li
                  key={symbol}
                  id={`${id}-${symbol}`}
                  role="option"
                  aria-selected={chosen.has(symbol)}
                  data-active={index === active || undefined}
                  className={styles.option}
                  onClick={() => {
                    setActive(index);
                    toggle(symbol);
                  }}
                >
                  <span className={styles.box}><CheckIcon /></span>
                  <span className={styles.symbol}>{symbol}</span>
                  <span className={styles.company}>{company}</span>
                </li>
              ))}
            </ul>
            {matches.length === 0 && <p className={styles.none}>{failed ? "Can't load the stock list. Retrying when the server is back." : query ? `No stock matches "${query}"` : 'Loading stocks…'}</p>}
          </div>
        )}
      </div>
    </div>
  );
});
