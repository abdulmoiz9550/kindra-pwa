import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { PublicUser } from '@kindra/shared';
import { api, errorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { usePublicConfig, useFeature } from '../../lib/config';
import { Alert, Button, Card, Field, Input, PageTitle, Select } from '../../components/ui';

/** Cuenta ciudadana opcional. */
export default function Register() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const setSession = useAuth((s) => s.setSession);
  const { data: cfg } = usePublicConfig();
  const referralsOn = useFeature('referrals');
  const [params] = useSearchParams();
  const [form, setForm] = useState({ alias: '', password: '', phone: '', email: '', name: '', sectorId: '', referralCode: (params.get('ref') || '').toUpperCase(), guardianName: '' });
  const [minor, setMinor] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const s = await api.post<{ token: string; user: PublicUser }>('/auth/register', { alias: form.alias, password: form.password, phone: form.phone || undefined, email: form.email || null, name: form.name || undefined, sectorId: form.sectorId || null, referralCode: referralsOn && form.referralCode.trim() ? form.referralCode.trim() : null, minor, guardianName: minor ? form.guardianName : null, guardianConsent: minor && guardianConsent });
      setSession(s);
      qc.clear();
      navigate('/perfil');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="Crear una cuenta" subtitle="La cuenta es opcional. Con ella sumas Raíces por hechos verificados, puedes disputar un retiro y ves tu historial desde cualquier teléfono." />
      <Card>
        <form onSubmit={submit}>
          <Field label="Alias" required hint="Hacia afuera apareces con tu alias, y solo si tú quieres.">
            <Input value={form.alias} onChange={set('alias')} minLength={3} required autoComplete="username" />
          </Field>
          <Field label="Contraseña" required hint="Mínimo 6 caracteres.">
            <Input type="password" value={form.password} onChange={set('password')} minLength={6} required autoComplete="new-password" />
          </Field>
          <Field label="Teléfono" required hint="Lo confirmamos con un código. Una cuenta por teléfono.">
            <Input type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" required />
          </Field>
          <Field label="Correo" hint="Opcional. Sirve para entrar con él.">
            <Input type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          </Field>
          <Field label="Nombre" required hint="Tu nombre solo lo vemos nosotros.">
            <Input value={form.name} onChange={set('name')} autoComplete="name" required />
          </Field>
          <label className="flex items-center gap-2 text-sm mb-3">
            <input type="checkbox" className="h-5 w-5 accent-[var(--primary)]" checked={minor} onChange={(e) => setMinor(e.target.checked)} /> Soy menor de edad
          </label>
          {minor && (
            <>
              <Field label="Nombre de tu mamá, tu papá o tu representante" required>
                <Input value={form.guardianName} onChange={set('guardianName')} required />
              </Field>
              <label className="flex items-start gap-2 text-sm mb-3">
                <input type="checkbox" className="h-5 w-5 mt-0.5 accent-[var(--primary)]" checked={guardianConsent} onChange={(e) => setGuardianConsent(e.target.checked)} required /> Mi representante me dio permiso y me acompaña para usar Kindra.
              </label>
            </>
          )}
          <Field label="Sector donde vives" hint="Opcional. Ayuda a mostrarte cómo va tu sector.">
            <Select value={form.sectorId} onChange={set('sectorId')}>
              <option value="">Prefiero no indicarlo</option>
              {cfg?.sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          {referralsOn && (
            <Field label="Código de invitación" hint="Opcional.">
              <Input value={form.referralCode} onChange={(e) => setForm({ ...form, referralCode: e.target.value.toUpperCase() })} placeholder="INV-XXXXXX" className="font-mono tracking-wider" />
            </Field>
          )}
          {error && (
            <Alert tone="bad" className="mb-3">
              {error}
            </Alert>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Creando…' : 'Crear cuenta'}
          </Button>
        </form>
        <p className="mt-4 text-sm text-center">
          ¿Ya tienes cuenta?{' '}
          <Link to="/ingresar" className="underline text-primary">
            Ingresar
          </Link>
        </p>
      </Card>
      <p className="mt-3 text-xs text-muted">Ningún dato personal es público. Tu perfil público está apagado hasta que tú lo enciendas.</p>
    </div>
  );
}
