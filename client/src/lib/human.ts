/**
 * Lanzamiento: protección invisible contra bots (Cloudflare Turnstile). Solo se usa en envíos sin sesión.
 * Sin clave de sitio configurada en el servidor, no hace nada.
 */
type Turnstile = { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void };

let siteKey: Promise<string | null> | null = null;
let script: Promise<void> | null = null;

const key = () =>
  (siteKey ??= fetch('/api/public/config')
    .then((r) => r.json())
    .then((c: { turnstileSiteKey?: string | null }) => c.turnstileSiteKey || null)
    .catch(() => {
      siteKey = null;
      return null;
    }));

const load = () =>
  (script ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      script = null;
      reject(new Error('turnstile'));
    };
    document.head.appendChild(s);
  }));

export async function humanToken(): Promise<string | null> {
  const sitekey = await key();
  if (!sitekey) return null;
  try {
    await load();
  } catch {
    return null;
  }
  const t = (window as unknown as { turnstile?: Turnstile }).turnstile;
  if (!t) return null;
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:3000';
    document.body.appendChild(el);
    let id = '';
    const done = (tok: string | null) => {
      resolve(tok);
      setTimeout(() => {
        try {
          t.remove(id);
        } catch {
          /* ya quitado */
        }
        el.remove();
      }, 0);
    };
    const timer = setTimeout(() => done(null), 20_000);
    id = t.render(el, { sitekey, appearance: 'interaction-only', callback: (tok: string) => (clearTimeout(timer), done(tok)), 'error-callback': () => (clearTimeout(timer), done(null)) });
  });
}
