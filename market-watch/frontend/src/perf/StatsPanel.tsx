import { useEffect, useState } from 'react';
import { readCellRenders } from './render-stats.ts';
import styles from './StatsPanel.module.css';

/** Compares cells actually rendered with what a table that re-renders on every update would have done. */
export function StatsPanel({ cells }: { cells: number }) {
  const [perSecond, setPerSecond] = useState(0);
  useEffect(() => {
    let last = readCellRenders();
    const timer = setInterval(() => {
      const total = readCellRenders();
      setPerSecond(total - last);
      last = total;
    }, 1_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <aside className={styles.panel} aria-label="Render statistics">
      <strong>{perSecond}</strong> cell renders/s · {cells} live cells on screen
    </aside>
  );
}
