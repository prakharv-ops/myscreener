import { memo } from 'react';
import { SortIcon } from '../../components/icons.tsx';
import { COLUMNS } from './columns.ts';
import styles from './MarketTable.module.css';
import type { Sort, SortKey } from './sort.ts';

interface TableHeaderProps {
  sort: Sort | null;
  onSort: (key: SortKey) => void;
}

export const TableHeader = memo(function TableHeader({ sort, onSort }: TableHeaderProps) {
  return (
    <thead>
      <tr>
        {COLUMNS.map(({ id, header, sticky, sortable, kind }) => {
          const className = `${styles.head} ${styles[id]} ${sticky ? styles.sticky : ''}`;
          if (kind === 'spacer') return <td key={id} aria-hidden="true" className={className} />;
          if (!sortable) return <th key={id} scope="col" className={className}>{header}</th>;
          const direction = sort?.key === id ? sort.direction : undefined;
          return (
            <th key={id} scope="col" className={className} aria-sort={direction ? `${direction}ending` : 'none'}>
              <button type="button" className={styles.sort} data-direction={direction} onClick={() => onSort(id as SortKey)}>
                {header}
                <SortIcon />
              </button>
            </th>
          );
        })}
      </tr>
    </thead>
  );
});
