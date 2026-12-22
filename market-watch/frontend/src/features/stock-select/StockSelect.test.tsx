import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { StockSelect } from './StockSelect.tsx';

const stocks = [
  { symbol: 'TCS', company: 'Tata Consultancy Services' },
  { symbol: 'INFY', company: 'Infosys' },
  { symbol: 'ITC', company: 'ITC Limited' },
  { symbol: 'SBIN', company: 'State Bank of India' },
  { symbol: 'TATASTEEL', company: 'Tata Steel' },
];
let current: readonly string[] = [];
function Harness({ initial }: { initial: string[] }) {
  const [selected, setSelected] = useState<readonly string[]>(initial);
  current = selected;
  return <StockSelect stocks={stocks} selected={selected} onChange={setSelected} failed={false} />;
}
const open = () => fireEvent.click(screen.getByRole('button', { name: /select stocks/i }));

describe('StockSelect', () => {
  afterEach(cleanup);

  it('shows three chips and counts the rest', () => {
    render(<Harness initial={['TCS', 'INFY', 'ITC', 'SBIN', 'TATASTEEL']} />);
    expect(screen.getAllByRole('button', { name: /^remove/i })).toHaveLength(3);
    expect(screen.getByText('+2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove INFY' }));
    expect(current).toEqual(['TCS', 'ITC', 'SBIN', 'TATASTEEL']);
  });

  it('adds and removes by clicking options, staying open', () => {
    render(<Harness initial={['TCS']} />);
    open();
    fireEvent.click(screen.getByRole('option', { name: /SBIN/ }));
    expect(current).toEqual(['TCS', 'SBIN']);
    fireEvent.click(screen.getByRole('option', { name: /TCS/ }));
    expect(current).toEqual(['SBIN']);
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('searches by company and works from the keyboard', () => {
    render(<Harness initial={[]} />);
    open();
    const search = screen.getByRole('combobox');
    fireEvent.change(search, { target: { value: 'tata' } });
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(current).toEqual(['TATASTEEL']);
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
