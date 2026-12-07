import { useState } from 'react';
import type { Business, RewardItem } from '@kindra/shared';
import { Button, Card, EmptyState, Field, Input, Select, Textarea } from '../../components/ui';
import { Section, useAdminAction, useAdminList } from './shared';

type Draft = Omit<RewardItem, 'id' | 'updatedAt'> & { id?: string };
const EMPTY: Draft = { title: '', category: '', businessId: null, costRaices: 100, availability: '', terms: '', active: true };

/** Lanzamiento: estructura del catálogo de premios. Se publica como «Próximamente»; las Raíces no tienen valor en dinero. */
export default function RewardsCatalog() {
  const q = useAdminList<RewardItem>('rewards');
  const allies = useAdminList<Business>('businesses');
  const { put, del, busy } = useAdminAction();
  const [d, setD] = useState<Draft | null>(null);
  const ally = (id: string | null) => allies.data?.find((b) => b.id === id)?.name ?? 'Sin comercio aliado';
  return (
    <Section title="Premios" subtitle="Categorías, comercio aliado, costo en Raíces, disponibilidad y condiciones. Por ahora se muestran como «Próximamente» y no tienen valor en dinero." actions={<Button size="sm" onClick={() => setD({ ...EMPTY })}>Nuevo premio</Button>}>
      {d && (
        <Card className="mb-3" title={d.id ? 'Editar premio' : 'Nuevo premio'}>
          <Field label="Nombre" required><Input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></Field>
          <Field label="Categoría" required><Input value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })} /></Field>
          <Field label="Comercio aliado">
            <Select value={d.businessId ?? ''} onChange={(e) => setD({ ...d, businessId: e.target.value || null })}>
              <option value="">Sin comercio aliado</option>
              {allies.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="Costo en Raíces" required><Input type="number" min={1} value={d.costRaices} onChange={(e) => setD({ ...d, costRaices: Number(e.target.value) })} /></Field>
          <Field label="Disponibilidad"><Input value={d.availability} onChange={(e) => setD({ ...d, availability: e.target.value })} placeholder="Ej.: 50 unidades, hasta agotar existencias" /></Field>
          <Field label="Condiciones"><Textarea value={d.terms} onChange={(e) => setD({ ...d, terms: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm mb-3"><input type="checkbox" checked={d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} /> Publicar en el catálogo (como «Próximamente»)</label>
          <div className="flex gap-2">
            <Button disabled={busy || d.title.length < 2 || d.category.length < 2 || !(d.costRaices >= 1)} onClick={async () => { if (await put('rewards', d, 'Premio guardado.')) setD(null); }}>Guardar</Button>
            <Button variant="ghost" onClick={() => setD(null)}>Cancelar</Button>
          </div>
        </Card>
      )}
      {!q.data?.length ? <EmptyState title="Todavía no hay premios" /> : (
        <Card>
          <ul className="divide-y divide-line text-sm">
            {q.data.map((r) => (
              <li key={r.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span><strong>{r.title}</strong> · {r.category} · {ally(r.businessId)} · {r.costRaices} Raíces{r.active ? '' : ' · oculto'}</span>
                <span className="flex gap-1">
                  <Button size="sm" variant="secondary" onClick={() => setD({ ...r })}>Editar</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => del(`rewards/${r.id}`, 'Premio eliminado.')}>Eliminar</Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Section>
  );
}
