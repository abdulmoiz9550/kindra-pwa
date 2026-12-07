import type { RequestHandler } from 'express';
import { HttpError } from '../core/errors';

/**
 * Lanzamiento: protección invisible contra bots (Cloudflare Turnstile) en los formularios que se envían sin sesión
 * (ingresar, crear cuenta, reportar, solicitar información, AURA). Sin TURNSTILE_SECRET_KEY queda apagada.
 */
export const requireHuman: RequestHandler = (req, _res, next) => {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || req.method !== 'POST' || req.auth || !req.path.startsWith('/api/') || req.path.startsWith('/api/tracking/traccar') || req.path === '/api/public/client-error') return next();
  const fail = () => next(new HttpError(403, 'No pudimos comprobar que eres una persona. Recarga la página e inténtalo de nuevo.', 'bot_check'));
  const token = req.header('x-turnstile-token');
  if (!token) return fail();
  fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token, remoteip: req.ip ?? '' }), signal: AbortSignal.timeout(10_000) })
    .then((r) => r.json() as Promise<{ success?: boolean }>)
    .then((d) => (d.success ? next() : fail()))
    // Si Cloudflare no responde, no se bloquea a la persona.
    .catch(() => next());
};
