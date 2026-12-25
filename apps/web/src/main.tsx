import '@fontsource-variable/archivo/wght.css';
import { createRoot } from 'react-dom/client';
import { KVStorage, TmdbClient } from '@stopscrolling/core';
import { App } from './App';
import './styles.css';

// Local dev may use VITE_TMDB_KEY directly; in production the key lives on the server behind /api/tmdb.
const devKey = import.meta.env.VITE_TMDB_KEY as string | undefined;
const api = new TmdbClient(devKey ? devKey : { proxyUrl: '/api/tmdb' });
const store = new KVStorage({
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: (k) => localStorage.removeItem(k),
});

createRoot(document.getElementById('root')!).render(<App api={api} store={store} />);
