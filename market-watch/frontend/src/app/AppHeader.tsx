import { useEffect, useState } from 'react';
import { LogoIcon, RefreshIcon } from '../components/icons.tsx';
import { useConnectionStatus, useMarket } from '../market/hooks.ts';
import styles from './AppHeader.module.css';

const STATUS_LABEL = { live: 'Live', connecting: 'Connecting', offline: 'Reconnecting' } as const;

export function AppHeader() {
  return (
    <header className={styles.header}>
      <span className={styles.logo}><LogoIcon /></span>
      <h1>Market Watch</h1>
      <div className={styles.status}>
        <ConnectionBadge />
        <span className={styles.divider} />
        <Clock />
      </div>
      <RefreshButton />
    </header>
  );
}

function ConnectionBadge() {
  const status = useConnectionStatus();
  return <span className={styles.badge} data-status={status} role="status">{STATUS_LABEL[status]}</span>;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Its own component, so the ticking second hand re-renders nothing else. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time dateTime={now.toISOString()} className={styles.clock}>
      <span>{dateFormat.format(now)}</span> <span>{timeFormat.format(now)}</span>
    </time>
  );
}

function RefreshButton() {
  const { socket } = useMarket();
  const [turns, setTurns] = useState(0);
  const refresh = () => {
    setTurns(turns + 1);
    socket.refresh();
  };
  return (
    <button type="button" className={styles.refresh} aria-label="Refresh prices" onClick={refresh}>
      <span style={{ transform: `rotate(${turns}turn)` }}><RefreshIcon /></span>
    </button>
  );
}
