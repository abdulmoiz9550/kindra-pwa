import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './styles.css';
import { useA11y, applyA11y } from './lib/a11y';
import { startOfflineSync } from './lib/offline';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 5_000 },
  },
});

applyA11y(useA11y.getState());
useA11y.subscribe((s) => applyA11y(s));
startOfflineSync();
registerSW({ immediate: true });

// Lanzamiento: monitoreo de errores de la PWA (solo mensaje y ruta).
const reportError = (message: string, stack?: string) => void fetch('/api/public/client-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, path: location.pathname, stack }) }).catch(() => undefined);
window.addEventListener('error', (e) => reportError(e.message, (e.error as Error | undefined)?.stack));
window.addEventListener('unhandledrejection', (e) => reportError(String((e.reason as Error)?.message ?? e.reason), (e.reason as Error)?.stack));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
