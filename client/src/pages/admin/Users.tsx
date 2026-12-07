import { useState } from 'react';
import type { Business, Vehicle, Role, User, Entity, Center, Sector, Photo, VerificationStatus, Space } from '@kindra/shared';
import { ROLES, ROLE_LABELS, INSTITUTIONAL_ROLES } from '@kindra/shared';
import { Card, Button, Field, Input, Select, Badge, Modal, Spinner, Tabs } from '../../components/ui';
import { Section, useAdminList, useAdminAction } from './shared';
import { useFeature } from '../../lib/config';

type UserRow = Omit<User, 'passwordHash'>;

interface Draft {
  id?: string;
  alias: string;
  name: string;
  phone: string;
  roles: Role[];
  entityId: string;
  centerId: string;
  sectorId: string;
  monitorSectorIds?: string[];
  password: string;
  active: boolean;
  verificationStatus: VerificationStatus;
  spaceId: string;
  appointmentDocumentRef: string;
  /** El usuario ya era administrador de entidad al abrir el formulario. */
  wasEntityAdmin: boolean;
  businessId: string;
  email: string;
  modules: string[] | null;
  vehicleId: string;
  operationalArea: string;
}

const EMPTY: Draft = { alias: '', name: '', phone: '', roles: ['citizen'], entityId: '', centerId: '', sectorId: '', password: '', active: true, verificationStatus: 'not_required', spaceId: '', appointmentDocumentRef: '', wasEntityAdmin: false, businessId: '', email: '', modules: null, vehicleId: '', operationalArea: '' };

const VERIF_LABEL: Record<VerificationStatus, string> = { not_required: 'no requerida', pending: 'pendiente', verified: 'verificado', rejected: 'rechazada' };

export default function Users() {
  const users = useAdminList<UserRow>('users');
  const entities = useAdminList<Entity>('entities');
  const businesses = useAdminList<Business>('businesses');
  const groupsOn = useFeature('community_groups');
  const centers = useAdminList<Center>('centers');
  const vehicles = useAdminList<Vehicle>('vehicles');
  const sectors = useAdminList<Sector>('sectors');
  const photos = useAdminList<Photo>('photos?moderation=all');
  const spaces = useAdminList<Space>('spaces');
  const { post, busy } = useAdminAction();
  const [tab, setTab] = useState<'all' | 'pending' | 'proposals'>('all');
  const [editing, setEditing] = useState<Draft | null>(null);

  const list = (users.data || []).filter((u) => tab === 'all' || (tab === 'pending' ? u.verificationStatus === 'pending' : (u.proposedRoles || []).length > 0));
  const selfieOf = (u: UserRow) => (u.selfiePhotoId ? photos.data?.find((p) => p.id === u.selfiePhotoId) : photos.data?.find((p) => p.kind === 'selfie' && p.uploadedBy === u.id));

  const edit = (u?: UserRow) =>
    setEditing(
      u
        ? { id: u.id, alias: u.alias, name: u.name || '', phone: u.phone || '', roles: u.roles, entityId: u.entityId || '', centerId: u.centerId || '', sectorId: u.sectorId || '', monitorSectorIds: u.monitorSectorIds ?? [], password: '', active: u.active, verificationStatus: u.verificationStatus, spaceId: u.spaceId || '', appointmentDocumentRef: u.appointment?.documentRef || '', wasEntityAdmin: u.roles.includes('entity_admin'), businessId: u.businessId || '', email: u.email || '', modules: u.modules ?? null, vehicleId: u.vehicleId || '', operationalArea: u.operationalArea || '' }
        : { ...EMPTY },
    );

  const save = async () => {
    if (!editing) return;
    const { wasEntityAdmin: _w, ...rest } = editing;
    const body = { ...rest, email: editing.email || null, vehicleId: editing.vehicleId || null, operationalArea: editing.operationalArea || null, businessId: editing.businessId || null, entityId: editing.entityId || null, centerId: editing.centerId || null, sectorId: editing.sectorId || null, spaceId: editing.spaceId || null, password: editing.password || undefined, name: editing.name || undefined, phone: editing.phone || undefined, appointmentDocumentRef: editing.appointmentDocumentRef || null };
    const r = await post('users', body, 'Usuario guardado.');
    if (r) setEditing(null);
  };

  const toggleRole = (r: Role) => editing && setEditing({ ...editing, roles: editing.roles.includes(r) ? editing.roles.filter((x) => x !== r) : [...editing.roles, r] });
  const institutional = editing?.roles.some((r) => INSTITUTIONAL_ROLES.includes(r));

  return (
    <Section
      title="Usuarios y activación de roles"
      subtitle="Una persona, una cuenta, varios roles. Los roles institucionales y el de contralor requieren verificación por selfie. Solo Kindra activa administradores de entidad (con designación por escrito) y evaluadores (propuestos por su entidad)."
      actions={<Button onClick={() => edit()}>Nuevo usuario</Button>}
    >
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'all', label: 'Todos', count: users.data?.length },
          { value: 'pending', label: 'Verificación pendiente', count: users.data?.filter((u) => u.verificationStatus === 'pending').length },
          { value: 'proposals', label: 'Propuestas de rol', count: users.data?.filter((u) => (u.proposedRoles || []).length > 0).length },
        ]}
      />
      {users.isLoading && <Spinner />}
      <ul className="grid md:grid-cols-2 gap-3 mt-2">
        {list.map((u) => {
          const selfie = selfieOf(u);
          return (
            <li key={u.id}>
              <Card
                title={
                  <span>
                    {u.alias} {u.isDemo && <Badge tone="info" icon={false}>prueba</Badge>}
                  </span>
                }
                subtitle={`${u.name || ''}${u.phone ? ` · ${u.phone}` : ''}`}
                actions={
                  <Button variant="ghost" size="sm" onClick={() => edit(u)}>
                    Editar
                  </Button>
                }
              >
                <div className="flex flex-wrap gap-1 mb-2">
                  {u.roles.map((r) => (
                    <Badge key={r} tone="primary" icon={false}>
                      {ROLE_LABELS[r]}
                    </Badge>
                  ))}
                  <Badge tone={u.verificationStatus === 'verified' ? 'ok' : u.verificationStatus === 'pending' ? 'warn' : 'neutral'}>Verificación: {VERIF_LABEL[u.verificationStatus]}</Badge>
                  {u.twoFactor?.enabled && <Badge tone="ok">dos pasos</Badge>}
                  {!u.active && <Badge tone="bad">inactivo</Badge>}
                </div>
                {u.appointment && <p className="text-xs text-muted mb-1">Designación: {u.appointment.documentRef}</p>}
                {(u.proposedRoles || []).map((p) => (
                  <div key={p.role} className="mt-2 rounded-lg border border-line p-2 text-sm">
                    <p>
                      Propuesto como <strong>{ROLE_LABELS[p.role]}</strong> por {entities.data?.find((e) => e.id === p.entityId)?.name || p.entityId}
                      {p.note ? `: ${p.note}` : ''}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" disabled={busy} onClick={() => post(`users/${u.id}/proposals/${p.role}/activate`, {}, 'Rol activado por Kindra.')}>
                        Activar
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => post(`users/${u.id}/proposals/${p.role}/reject`, {}, 'Propuesta rechazada.')}>
                        Rechazar
                      </Button>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-muted">
                  {u.entityId ? `Entidad: ${entities.data?.find((e) => e.id === u.entityId)?.name || u.entityId}` : 'Sin entidad'}
                  {u.centerId ? ` · Centro: ${centers.data?.find((c) => c.id === u.centerId)?.name || u.centerId}` : ''}
                </p>
                {u.verificationStatus === 'pending' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {u.idPhotoId && photos.data?.find((p) => p.id === u.idPhotoId) && <img src={photos.data.find((p) => p.id === u.idPhotoId)!.url} alt={`Documento de ${u.alias}`} className="h-16 w-24 rounded-lg object-cover border border-line" />}
                    {selfie ? <img src={selfie.url} alt={`Selfie de ${u.alias}`} className="h-16 w-16 rounded-lg object-cover border border-line" /> : <span className="text-xs text-muted">Sin selfie adjunta</span>}
                    {u.livenessChallenge && <span className="text-xs">Gesto pedido: {u.livenessChallenge}</span>}
                    <Button size="sm" disabled={busy} onClick={() => post(`users/${u.id}/verification`, { status: 'verified' }, 'Usuario verificado.')}>
                      Verificar
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => post(`users/${u.id}/verification`, { status: 'rejected' }, 'Verificación rechazada.')}>
                      Rechazar
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar usuario' : 'Nuevo usuario'} wide>
        {editing && (
          <div>
            <div className="grid sm:grid-cols-2 sm:gap-3">
              <Field label="Alias público" required>
                <Input value={editing.alias} onChange={(e) => setEditing({ ...editing, alias: e.target.value })} />
              </Field>
              <Field label="Nombre">
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Field>
              <Field label="Teléfono">
                <Input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
              </Field>
              <Field label={editing.id ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'} required={!editing.id}>
                <Input type="password" value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} autoComplete="new-password" />
              </Field>
            </div>
            <fieldset className="mb-4">
              <legend className="label">Roles</legend>
              <div className="flex flex-wrap gap-2">
                {ROLES.filter((r) => groupsOn || (r !== 'community' && r !== 'coastal')).map((r) => (
                  <label key={r} className={`chip cursor-pointer ${editing.roles.includes(r) ? 'chip-active' : ''}`}>
                    <input type="checkbox" className="sr-only" checked={editing.roles.includes(r)} onChange={() => toggleRole(r)} /> {ROLE_LABELS[r]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid sm:grid-cols-3 sm:gap-3">
              <Field label="Entidad" required={institutional}>
                <Select value={editing.entityId} onChange={(e) => setEditing({ ...editing, entityId: e.target.value })}>
                  <option value="">Sin entidad</option>
                  {(entities.data || []).map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Centro asignado" required={editing.roles.includes('center') || editing.roles.includes('processing')}>
                <Select value={editing.centerId} onChange={(e) => setEditing({ ...editing, centerId: e.target.value })}>
                  <option value="">Sin centro</option>
                  {(centers.data || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {editing.roles.includes('monitor') && (
                <fieldset className="mb-3">
                  <legend className="label">Sectores que verifica como Contralor Comunitario</legend>
                  <div className="flex flex-wrap gap-2">{(sectors.data || []).map((s) => <button key={s.id} type="button" aria-pressed={(editing.monitorSectorIds ?? []).includes(s.id)} className={`chip ${(editing.monitorSectorIds ?? []).includes(s.id) ? 'chip-active' : ''}`} onClick={() => setEditing({ ...editing, monitorSectorIds: (editing.monitorSectorIds ?? []).includes(s.id) ? (editing.monitorSectorIds ?? []).filter((x) => x !== s.id) : [...(editing.monitorSectorIds ?? []), s.id] })}>{s.parish ? `${s.parish} · ` : ''}{s.name}</button>)}</div>
                </fieldset>
              )}
              <Field label="Sector de residencia">
                <Select value={editing.sectorId} onChange={(e) => setEditing({ ...editing, sectorId: e.target.value })}>
                  <option value="">Sin sector</option>
                  {(sectors.data || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="grid sm:grid-cols-2 sm:gap-3">
              <Field label="Correo"><Input type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
              <fieldset className="mb-4">
                <legend className="label">Módulos</legend>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.modules === null} onChange={(e) => setEditing({ ...editing, modules: e.target.checked ? null : ['debris'] })} /> Todos los activos</label>
                {editing.modules !== null && ([['debris', 'Escombros'], ['oil', 'Aceite de cocina usado']] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.modules!.includes(k)} onChange={(e) => setEditing({ ...editing, modules: e.target.checked ? [...editing.modules!, k] : editing.modules!.filter((x) => x !== k) })} /> {l}</label>)}
              </fieldset>
              {editing.roles.includes('driver') && <Field label="Vehículo asignado"><Select value={editing.vehicleId} onChange={(e) => setEditing({ ...editing, vehicleId: e.target.value })}><option value="">Sin asignar</option>{vehicles.data?.filter((v) => !editing.entityId || v.entityId === editing.entityId).map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}</Select></Field>}
              {editing.roles.includes('driver') && <Field label="Área operativa"><Input value={editing.operationalArea} onChange={(e) => setEditing({ ...editing, operationalArea: e.target.value })} /></Field>}
            </div>
            {editing.roles.includes('business') && (
              <Field label="Comercio" required>
                <Select value={editing.businessId} onChange={(e) => setEditing({ ...editing, businessId: e.target.value })}>
                  <option value="">Elige el comercio</option>
                  {businesses.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </Field>
            )}
            {editing.roles.includes('entity_admin') && (
              <Field label="Documento de designación por escrito" required={!editing.wasEntityAdmin} hint="Oficio o carta en que la institución o empresa designa a esta persona. Kindra lo activa al guardar.">
                <Input value={editing.appointmentDocumentRef} disabled={editing.wasEntityAdmin} onChange={(e) => setEditing({ ...editing, appointmentDocumentRef: e.target.value })} placeholder="Ej.: Oficio EE-2026-014" />
              </Field>
            )}
            <div className="grid sm:grid-cols-3 sm:gap-3">
              <Field label="Espacio (convenio)">
                <Select value={editing.spaceId} onChange={(e) => setEditing({ ...editing, spaceId: e.target.value })}>
                  <option value="">El de su entidad o el principal</option>
                  {(spaces.data || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Estado de verificación">
                <Select value={editing.verificationStatus} onChange={(e) => setEditing({ ...editing, verificationStatus: e.target.value as VerificationStatus })}>
                  {(Object.keys(VERIF_LABEL) as VerificationStatus[]).map((v) => (
                    <option key={v} value={v}>
                      {VERIF_LABEL[v]}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="flex items-center gap-2 text-sm mt-7">
                <input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Cuenta activa
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancelar
              </Button>
              <Button onClick={save} disabled={busy}>
                Guardar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Section>
  );
}
