import { env } from './config/env';
import { createApp } from './app';
import { initPlatform } from './bootstrap';
import { startScheduler, stopScheduler } from './services/escalation';
import { startTraccarPoller } from './services/traccar';
import { db } from './core/db';
import { recordError } from './services/errorLog';
import { createBackup, dailyRemoteBackup, monthlyRestoreTest } from './services/backup';

async function main() {
  await initPlatform();
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[kindra] servidor escuchando en http://localhost:${env.port}  (modo demo: ${env.demoMode ? 'sí' : 'no'})`);
  });
  // Lanzamiento: monitoreo de errores que no pasan por una petición.
  process.on('unhandledRejection', (err) => recordError('server', (err as Error)?.message ?? String(err), null, (err as Error)?.stack ?? null));
  process.on('uncaughtException', (err) => recordError('server', err.message, null, err.stack ?? null));
  startScheduler(env.jobsIntervalSeconds);
  startTraccarPoller();
  // Copias automáticas (v4.0, sección 10). Apagadas salvo que el despliegue indique un disco persistente.
  const backupHours = Number(process.env.BACKUP_INTERVAL_HOURS) || 0;
  if (backupHours > 0) setInterval(() => void createBackup().catch((err) => console.error('[backup] error:', (err as Error).message)), backupHours * 3_600_000).unref();

  // Servicio siempre despierto: en Render el plan gratuito se duerme tras 15 minutos sin visitas. El servidor se
  // visita a sí mismo por su dirección pública cada 10 minutos para cargar al instante a cualquier hora.
  const publicUrl = process.env.RENDER_EXTERNAL_URL || process.env.KEEP_ALIVE_URL;
  if (publicUrl && process.env.KEEP_ALIVE !== 'false') {
    const ping = () => void fetch(`${publicUrl.replace(/\/$/, '')}/api/health`).catch(() => undefined);
    setInterval(ping, 10 * 60_000).unref();
  }

  // En Render el disco se borra: la copia diaria queda en Supabase.
  if (process.env.RENDER) {
    const daily = () => void dailyRemoteBackup().then(() => monthlyRestoreTest()).catch((err) => console.error('[backup] error:', (err as Error).message));
    setTimeout(daily, 60_000).unref();
    setInterval(daily, 3_600_000).unref();
  }

  const shutdown = async () => {
    stopScheduler();
    server.close();
    try {
      await db().flush();
      await db().persistence.close();
    } catch {
      /* ignorar */
    }
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[kindra] error fatal al iniciar:', err);
  process.exit(1);
});
