import { env } from './config/env';
import { Db, setDb } from './core/db';
import { MemoryPersistence } from './persistence/memory';
import { PostgresPersistence, defaultSchemaPath } from './persistence/postgres';
import type { Persistence } from './persistence/types';
import { ensureDefaults, getConfig, updateConfig } from './services/config';
import { geminiReady } from './services/gemini';
import { photoStoreName } from './services/photoStore';
import { replayAll } from './core/events';
import { seedDemo } from './seed/demo';
import { startClean } from './seed/clean';
import { createBackup } from './services/backup';
import { ensureReportSnapshots } from './services/reportSnapshots';
import path from 'node:path';

export interface BootOptions {
  persistence?: Persistence;
  seed?: boolean;
  quiet?: boolean;
}

/** Inicializa persistencia, estado en memoria, proyecciones y datos de demostración. */
export async function initPlatform(opts: BootOptions = {}): Promise<Db> {
  const log = opts.quiet ? () => undefined : console.log;
  let persistence: Persistence;
  if (opts.persistence) persistence = opts.persistence;
  else if (env.dbDriver === 'postgres') {
    if (!env.databaseUrl) throw new Error('DB_DRIVER=postgres requiere DATABASE_URL');
    persistence = new PostgresPersistence(env.databaseUrl, env.databaseSsl, defaultSchemaPath(env.serverRoot));
  } else {
    persistence = new MemoryPersistence(env.persistFile ? path.join(env.dataDir, 'db.json') : null);
  }
  await persistence.init();
  const db = new Db(persistence);
  setDb(db);
  await db.load();
  log(`[kindra] persistencia: ${persistence.name}${persistence.name === 'memory' && env.persistFile ? ' (archivo data/db.json)' : ''}`);
  log(`[kindra] fotos: ${photoStoreName()}`);
  ensureDefaults();
  // Lanzamiento: sin modo demostración no queda ningún dato de muestra ni cuenta de prueba. La primera vez se hace una
  // copia cifrada y se borra todo; solo se conservan la aprobación de cifras oficiales y las funciones encendidas.
  if (!env.demoMode && !opts.persistence && db.list('users').some((u) => u.isDemo) && process.env.ADMIN_ALIAS && (process.env.ADMIN_PASSWORD || '').length >= 12) {
    const keep = { publicReport: getConfig().publicReport, features: getConfig().features };
    const backup = await createBackup().catch((err) => {
      throw new Error(`no se pudo hacer la copia antes de borrar los datos de muestra: ${(err as Error).message}`);
    });
    await db.resetAll();
    ensureDefaults();
    updateConfig({ ...keep, demoMode: false } as never);
    log(`[kindra] lanzamiento: datos de muestra y cuentas de prueba borrados (copia previa ${backup.file})`);
  }
  if (!env.demoMode && getConfig().demoMode) updateConfig({ demoMode: false });
  const replayed = replayAll();
  log(`[kindra] proyecciones reconstruidas desde ${replayed} eventos`);
  const shouldSeed = opts.seed ?? (env.demoMode && env.seedOnEmpty && db.count('origins') === 0 && db.allEvents().length === 0);
  if (shouldSeed) {
    const summary = await seedDemo();
    log(`[kindra] datos simulados cargados: ${summary.origins} orígenes, ${summary.trips} viajes, ${summary.batches} lotes, ${summary.events} eventos`);
  }
  else if (!env.demoMode && process.env.ADMIN_ALIAS && process.env.ADMIN_PASSWORD && startClean(process.env.ADMIN_ALIAS, process.env.ADMIN_PASSWORD, process.env.ADMIN_EMAIL)) log('[kindra] arranque real: base vacía preparada sin datos simulados');
  ensureReportSnapshots();
  ensureDefaults();
  // Sugerencias de IA sobre fotos: encendidas una sola vez al autorizarse Gemini; después manda Administración → Funciones.
  if (geminiReady() && !getConfig().provisionalFlags.aiPhotosEnabled) updateConfig({ features: { ...getConfig().features, ai_photo_detection: true }, provisionalFlags: { ...getConfig().provisionalFlags, aiPhotosEnabled: true } });
  return db;
}
