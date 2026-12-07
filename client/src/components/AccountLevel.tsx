import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicUser } from '@kindra/shared';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { toast } from '../lib/toast';
import { Button, Card, Input } from './ui';

/** Lanzamiento: confirmar el teléfono con un código (sin eso no se suman Raíces) y perfil público apagado por defecto. */
export function AccountLevel({ user }: { user: PublicUser }) {
  const setUser = useAuth((s) => s.setUser);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="mb-3" title="Tu cuenta">
      {user.phoneVerified ? (
        <p className="text-sm">Teléfono confirmado. Sumas Raíces cuando alguien confirma tu aporte.</p>
      ) : (
        <div className="text-sm space-y-2">
          <p>Confirma tu teléfono con un código para empezar a sumar Raíces.</p>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(async () => { await api.post('/auth/phone/send'); setSent(true); toast.success('Te enviamos un código por WhatsApp.'); })}>Enviar código</Button>
          {sent && (
            <div className="flex gap-2">
              <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={6} placeholder="Código de 6 cifras" aria-label="Código" />
              <Button size="sm" disabled={busy || code.length < 6} onClick={() => run(async () => { const r = await api.post<{ user: PublicUser }>('/auth/phone/confirm', { code }); setUser(r.user); toast.success('Teléfono confirmado.'); })}>Confirmar</Button>
            </div>
          )}
        </div>
      )}
      <label className="flex items-center gap-2 text-sm mt-3">
        <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={!!user.publicProfile} disabled={busy} onChange={(e) => run(async () => { const r = await api.put<{ user: PublicUser }>('/profiles/account', { publicProfile: e.target.checked }); setUser(r.user); })} />
        Mostrar mi perfil público (solo tu alias y tu nivel)
      </label>
      {!user.minor && user.verificationStatus !== 'verified' && <p className="text-xs text-muted mt-2">Para canjear premios o tener un rol operativo o institucional, <Link className="underline text-primary" to="/verificacion">verifica tu identidad</Link>.</p>}
    </Card>
  );
}
