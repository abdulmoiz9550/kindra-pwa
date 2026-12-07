import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { initPlatform } from '../src/bootstrap';
import { MemoryPersistence } from '../src/persistence/memory';
import { db } from '../src/core/db';
import { registerCitizen, demoSwitch, livenessChallenge, submitSelfie, listDemoRoles } from '../src/services/auth';
import { setVerification, upsertUser } from '../src/services/admin';
import { registerPhoto } from '../src/services/photos';
import { suggestFromPhoto } from '../src/services/ai';
import { computePoints } from '../src/services/points';
import { getConfig } from '../src/services/config';
import { PRIVACY_TEXT } from '../src/config/helpTexts';

before(async () => {
  process.env.JOBS_INTERVAL_SECONDS = '0';
  await initPlatform({ persistence: new MemoryPersistence(null), seed: true, quiet: true });
});

test('lanzamiento · cuenta: nombre y teléfono obligatorios, una cuenta por teléfono, sin Raíces hasta confirmar', () => {
  assert.throws(() => registerCitizen({ alias: 'sin-nombre', password: 'secreto1', phone: '04141110001' }), /nombre/);
  const { user } = registerCitizen({ alias: 'lanz-1', password: 'secreto1', name: 'Ana', phone: '0414-111-0002' });
  assert.equal(user.phoneVerified, false);
  assert.equal(user.publicProfile, false);
  assert.throws(() => registerCitizen({ alias: 'lanz-2', password: 'secreto1', name: 'Bea', phone: '04141110002' }), /teléfono/);
  assert.equal(computePoints(user.id).points, 0);
});

test('lanzamiento · menores: permiso del representante, sin verificación y sin roles operativos', () => {
  assert.throws(() => registerCitizen({ alias: 'menor-1', password: 'secreto1', name: 'Luis', phone: '04141110003', minor: true }), /representante/);
  const { user } = registerCitizen({ alias: 'menor-2', password: 'secreto1', name: 'Luis', phone: '04141110004', minor: true, guardianName: 'María', guardianConsent: true });
  const u = db().get('users', user.id)!;
  assert.throws(() => livenessChallenge(u));
  assert.throws(() => upsertUser({ id: u.id, alias: u.alias, roles: ['citizen', 'monitor'] } as never));
});

test('lanzamiento · verificación: documento y selfie en vivo; al decidir se borran ambas fotos', () => {
  const { user } = registerCitizen({ alias: 'verif-1', password: 'secreto1', name: 'Rosa', phone: '04141110005' });
  const idp = registerPhoto({ id: 'ph_doc_1', url: '/uploads/doc1.jpg', kind: 'document', moderation: 'pending', uploadedAt: new Date().toISOString() });
  const sel = registerPhoto({ id: 'ph_sel_1', url: '/uploads/sel1.jpg', kind: 'selfie', moderation: 'pending', uploadedAt: new Date().toISOString() });
  assert.throws(() => submitSelfie(db().get('users', user.id)!, sel.id, idp.id), /gesto/);
  assert.ok(livenessChallenge(db().get('users', user.id)!));
  submitSelfie(db().get('users', user.id)!, sel.id, idp.id);
  const done = setVerification(user.id, 'verified');
  assert.equal(done.verificationStatus, 'verified');
  assert.equal(done.idPhotoId, null);
  assert.equal(done.selfiePhotoId, null);
  assert.ok(!db().get('photos', idp.id) && !db().get('photos', sel.id));
});

test('lanzamiento · administración nunca por cuenta compartida; IA solo con fotos de carga en los centros', async () => {
  assert.throws(() => demoSwitch('admin'));
  assert.ok(!listDemoRoles().some((r) => r.role === 'admin'));
  const ph = registerPhoto({ id: 'ph_trip_ia', url: '/uploads/t.jpg', kind: 'trip_departure', moderation: 'approved', uploadedAt: new Date().toISOString() });
  const features = getConfig().features;
  db().put('config', { ...getConfig(), features: { ...features, ai_photo_detection: true }, id: 'main' } as never);
  await assert.rejects(() => suggestFromPhoto({ id: 'x', role: 'center', entityId: null }, ph.id, async () => ({ text: '{}', model: 'x' })), (e: { code?: string }) => e.code === 'ai_citizen_photo');
});

test('lanzamiento · aviso de privacidad nuevo, sin fecha pública', () => {
  const help = getConfig().help!;
  assert.equal(help.privacy, PRIVACY_TEXT);
  assert.match(help.privacy, /Desechos con Destinos/);
  assert.doesNotMatch(help.privacy, /Versión del/);
});
