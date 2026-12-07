import { db } from '../core/db';
import { newId, nowIso } from '../core/ids';

/** Lanzamiento: monitoreo de errores. Guarda los últimos 500 (servidor y PWA) para Administración → Gobierno. */
export function recordError(source: 'server' | 'client', message: string, path: string | null, stack: string | null): void {
  try {
    const store = db();
    store.put('errorLogs', { id: newId('er'), at: nowIso(), source, message: message || 'Error sin mensaje', path, stack });
    const all = store.list('errorLogs');
    if (all.length > 500) for (const e of all.sort((a, b) => (a.at < b.at ? -1 : 1)).slice(0, all.length - 500)) store.remove('errorLogs', e.id);
  } catch {
    /* el monitoreo nunca debe romper la petición */
  }
  console.error(`[error:${source}] ${message}${path ? ` (${path})` : ''}`);
}
