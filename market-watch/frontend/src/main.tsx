import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.tsx';
import { MarketClient } from './market/market-client.ts';
import './styles/fonts.css';
import './styles/global.css';

const client = new MarketClient();
client.socket.connect();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App client={client} />
  </StrictMode>,
);
