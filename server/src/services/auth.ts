import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { PublicUser, Role, User } from '@kindra/shared';
import { INSTITUTIONAL_ROLES, DEFAULT_SPACE_ID } from '@kindra/shared';
import { db } from '../core/db';
import { env } from '../config/env';
import { newId, nowIso } from '../core/ids';
import { HttpError, badRequest, forbidden, notFound, unauthorized } from '../core/errors';
import { computePoints } from './points';
import { getConfig } from './config';
import { assertFeature, isFeatureOn } from './features';
import { findReferrer, newCardCode, newReferralCode } from './referrals';
import { spaceOfSector } from './spaces';
import { checkTwoFactorCode } from './twoFactor';

export interface TokenPayload {
  userId: string;
  activeRole: Role;
  /** La sesión completó la verificación en dos pasos. */
  mfa?: boolean;
}

export const hashPassword = (pw: string) => bcrypt.hashSync(pw, 8);
export const checkPassword = (pw: string, hash?: string) => !!hash && bcrypt.compareSync(pw, hash);

export function issueToken(userId: string, activeRole: Role, mfa = false): string {
  // Una sesión verificada en dos pasos dura menos: 12 horas.
  return jwt.sign({ userId, activeRole, mfa } satisfies TokenPayload, env.jwtSecret, { expiresIn: mfa ? '12h' : '30d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, env.jwtSecret) as TokenPayload;
  } catch {
    return null;
  }
}

export function toPublicUser(user: User, activeRole: Role, mfa = false): PublicUser {
  const { passwordHash: _ph, ...rest } = user;
  const pts = computePoints(user.id);
  const entity = user.entityId ? db().get('entities', user.entityId) : undefined;
  return {
    ...rest,
    activeRole,
    points: pts.points,
    level: pts.level,
    consecutiveRejections: pts.consecutiveRejections,
    suspendedUntil: pts.suspendedUntil,
    entityName: entity?.name ?? null,
    vehiclePlate: user.vehicleId ? db().get('vehicles', user.vehicleId)?.plate ?? null : null,
    profilePhotoUrl: user.profilePhotoId ? db().get('photos', user.profilePhotoId)?.url ?? null : null,
    mfa,
  };
}

/** Comunidades y grupos costeros no se ofrecen mientras estén ocultos. */
// Addendum v4.2: Hogar y Comercio pertenecen al módulo de aceite, que sigue apagado.
const roleVisible = (r: Role) => ((r !== 'community' && r !== 'coastal') || isFeatureOn('community_groups')) && ((r !== 'householder' && r !== 'business') || isFeatureOn('oil_module'));

function defaultRole(user: User): Role {
  const order: Role[] = ['admin', 'entity_admin', 'coordinator', 'removal', 'driver', 'center', 'processing', 'evaluator', 'supervisor', 'destination', 'business', 'community', 'coastal', 'householder', 'monitor', 'citizen'];
  for (const r of order) if (user.roles.includes(r) && roleVisible(r)) return r;
  return 'citizen';
}

/** Cuenta activa que corresponde a un alias o teléfono. */
export function findLoginUser(identifier: string): User | undefined {
  const id = identifier.trim().toLowerCase();
  const digits = id.replace(/\D/g, '');
  return db().find('users', (u) => u.active && (u.alias.toLowerCase() === id || (!!u.email && u.email === id) || (digits.length >= 7 && (u.phone || '').replace(/\D/g, '') === digits)));
}

export function login(identifier: string, password: string): { token: string; user: PublicUser } {
  const user = findLoginUser(identifier);
  if (!user || !checkPassword(password, user.passwordHash)) throw unauthorized('Alias o contraseña incorrectos.');
  const role = defaultRole(user);
  return { token: issueToken(user.id, role), user: toPublicUser(user, role) };
}

/** Un teléfono por cuenta: se compara solo con los dígitos (los 10 últimos). */
export const phoneKey = (phone?: string | null) => (phone || '').replace(/\D/g, '').slice(-10);

export function registerCitizen(input: { email?: string | null; alias: string; password: string; phone?: string; name?: string; sectorId?: string | null; referralCode?: string | null; minor?: boolean; guardianName?: string | null; guardianConsent?: boolean }): { token: string; user: PublicUser } {
  const alias = input.alias.trim();
  // Lanzamiento: la cuenta lleva alias, nombre y teléfono (se confirma con un código); una cuenta por teléfono.
  if (!input.name?.trim()) throw badRequest('Escribe tu nombre. Solo lo ve el equipo de Kindra.');
  if (phoneKey(input.phone).length < 10) throw badRequest('Escribe tu número de teléfono completo.');
  if (db().find('users', (u) => phoneKey(u.phone) === phoneKey(input.phone))) throw badRequest('Ya existe una cuenta con ese teléfono. Ingresa con ella.', 'phone_taken');
  if (input.minor && (!input.guardianName?.trim() || !input.guardianConsent)) throw badRequest('Si eres menor de edad, indica el nombre de tu mamá, tu papá o tu representante y confirma que te dio permiso.');
  if (alias.length < 3) throw badRequest('El alias debe tener al menos 3 caracteres.');
  if (alias.includes('@')) throw badRequest('El alias no puede ser un correo. Usa el campo de correo.');
  if (input.password.length < 6) throw badRequest('La contraseña debe tener al menos 6 caracteres.');
  if (db().find('users', (u) => u.alias.toLowerCase() === alias.toLowerCase())) throw badRequest('Ese alias ya está en uso. Elige otro.');
  if (input.email && db().find('users', (u) => u.email === input.email!.trim().toLowerCase())) throw badRequest('No se pudo crear la cuenta con esos datos. Prueba con otro correo o ingresa.');
  // Referidos (addendum, parte 2): se guarda quién invitó; los puntos llegan solo cuando el primer reporte se valida.
  let referredBy: string | null = null;
  if (input.referralCode?.trim() && isFeatureOn('referrals')) {
    const referrer = findReferrer(input.referralCode);
    if (!referrer) throw badRequest('Ese código de invitación no existe. Revísalo o deja el campo vacío.', 'bad_referral');
    referredBy = referrer.id;
  }
  const user: User = {
    id: newId('us'),
    alias,
    name: input.name?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    email: input.email?.trim().toLowerCase() || null,
    roles: ['citizen'],
    entityId: null,
    centerId: null,
    sectorId: input.sectorId ?? null,
    passwordHash: hashPassword(input.password),
    verificationStatus: 'not_required',
    active: true,
    createdAt: nowIso(),
    spaceId: input.sectorId ? spaceOfSector(input.sectorId) : DEFAULT_SPACE_ID,
    cardCode: newCardCode(),
    referralCode: newReferralCode(),
    referredBy,
    phoneVerified: false,
    minor: !!input.minor,
    guardian: input.minor ? { name: input.guardianName!.trim(), consentAt: nowIso() } : null,
    publicProfile: false,
  };
  db().put('users', user);
  return { token: issueToken(user.id, 'citizen'), user: toPublicUser(user, 'citizen') };
}

/** 18.4: pre-registro por código para personas sin teléfono. El código actúa como credencial. */
export function loginWithPreregCode(code: string): { token: string; user: PublicUser } {
  assertFeature('preregistration');
  const store = db();
  const c = store.get('preregistrationCodes', code.trim().toUpperCase());
  if (!c) throw notFound('Ese código de pre-registro no existe.');
  let user = c.userId ? store.get('users', c.userId) : undefined;
  if (!user) {
    user = {
      id: newId('us'),
      alias: c.alias,
      roles: ['citizen'],
      entityId: null,
      centerId: null,
      sectorId: null,
      verificationStatus: 'not_required',
      preregCode: c.code,
      active: true,
      createdAt: nowIso(),
    };
    store.put('users', user);
    store.put('preregistrationCodes', { ...c, used: true, userId: user.id });
  }
  return { token: issueToken(user.id, 'citizen'), user: toPublicUser(user, 'citizen') };
}

export function switchActiveRole(user: User, role: Role, mfa = false): { token: string; user: PublicUser } {
  if (!user.roles.includes(role) || !roleVisible(role)) throw forbidden('No tienes ese rol activado.');
  if (INSTITUTIONAL_ROLES.includes(role) || role === 'monitor') {
    if (user.verificationStatus !== 'verified') throw forbidden('Este rol requiere completar la verificación de identidad.');
  }
  return { token: issueToken(user.id, role, mfa), user: toPublicUser(user, role, mfa) };
}

/** Segundo paso: con el código de la aplicación, la sesión queda verificada (requisito del Administrador Principal). */
export function completeTwoFactor(user: User, activeRole: Role, code: string): { token: string; user: PublicUser } {
  checkTwoFactorCode(user, code);
  return { token: issueToken(user.id, activeRole, true), user: toPublicUser(user, activeRole, true) };
}

export function sessionAfterEnable(user: User, activeRole: Role): { token: string; user: PublicUser } {
  return { token: issueToken(user.id, activeRole, true), user: toPublicUser(user, activeRole, true) };
}

/** 19.3: cambio rápido entre usuarios de prueba, uno por rol. Solo en modo demo. */
export function demoSwitch(role: Role): { token: string; user: PublicUser } {
  // Lanzamiento: la administración nunca se abre con una cuenta compartida.
  if (role === 'admin') throw forbidden('La administración entra con su propia cuenta.');
  if (!getConfig().demoMode) throw forbidden('El cambio rápido de rol solo está disponible en modo demostración.');
  if (!roleVisible(role)) throw forbidden('Ese perfil no está disponible.');
  const user = db().find('users', (u) => !!u.isDemo && u.roles.includes(role) && u.active);
  if (!user) throw notFound(`No hay usuario de prueba para el rol ${role}.`);
  return { token: issueToken(user.id, role), user: toPublicUser(user, role) };
}

const LIVENESS = ['Mira a la cámara y levanta la mano derecha.', 'Tócate la oreja izquierda con la mano.', 'Muestra tres dedos junto a tu cara.', 'Gira un poco la cabeza a la derecha.', 'Sonríe y muestra el pulgar hacia arriba.', 'Pon la mano abierta junto a tu mejilla.'];

/** Prueba de vida: un gesto al azar que la persona hace en la selfie tomada en vivo; la administración lo comprueba. */
export function livenessChallenge(user: User): string {
  if (user.minor) throw forbidden('Las personas menores de edad no pasan por verificación de identidad.');
  const challenge = LIVENESS[Math.floor(Math.random() * LIVENESS.length)];
  db().update('users', user.id, { livenessChallenge: challenge });
  return challenge;
}

export function submitSelfie(user: User, photoId: string, idPhotoId?: string | null): PublicUser {
  if (user.minor) throw forbidden('Las personas menores de edad no pasan por verificación de identidad.');
  const p = db().get('photos', photoId);
  if (!p) throw badRequest('La foto no existe.');
  if (!idPhotoId || !db().get('photos', idPhotoId)) throw badRequest('Falta la foto de tu documento de identidad.');
  if (!user.livenessChallenge) throw badRequest('Pide primero el gesto para la selfie.');
  const next = db().update('users', user.id, { selfiePhotoId: photoId, idPhotoId, verificationStatus: 'pending' });
  return toPublicUser(next, defaultRole(next));
}

export function listDemoRoles(): { role: Role; alias: string }[] {
  if (!getConfig().demoMode) return [];
  const out: { role: Role; alias: string }[] = [];
  const roles: Role[] = ['citizen', 'monitor', 'coordinator', 'removal', 'center', 'evaluator', 'supervisor', 'destination', 'entity_admin', 'admin', 'driver', 'processing', 'householder', 'community', 'business', 'coastal'];
  for (const r of roles.filter((x) => roleVisible(x) && x !== 'admin')) {
    const u = db().find('users', (x) => !!x.isDemo && x.roles.includes(r) && x.active);
    if (u) out.push({ role: r, alias: u.alias });
  }
  return out;
}

// ---------------------------------------------------------------- lanzamiento: confirmar el teléfono con un código

const phoneCodes = new Map<string, { code: string; expires: number; tries: number }>();

/** Número internacional para WhatsApp: 0414… (Venezuela) pasa a 58414…. */
export const waNumber = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return d.length === 11 && d.startsWith('0') ? `58${d.slice(1)}` : d;
};

/** Envía un código de 6 cifras por WhatsApp (plantilla de autenticación aprobada por Meta). */
export async function sendPhoneCode(user: User): Promise<void> {
  if (!user.phone) throw badRequest('Tu cuenta no tiene teléfono.');
  if (user.phoneVerified) throw badRequest('Tu teléfono ya está confirmado.');
  const prev = phoneCodes.get(user.id);
  if (prev && prev.expires - 9 * 60_000 > Date.now()) throw badRequest('Espera un minuto antes de pedir otro código.');
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const { whatsappConfigured, sendAuthCode } = await import('./whatsapp');
  if (!whatsappConfigured()) throw new HttpError(503, 'El envío de códigos todavía no está disponible. Tu cuenta queda creada; confirma el teléfono más tarde desde tu perfil.', 'otp_unavailable');
  if (!(await sendAuthCode(waNumber(user.phone), code))) throw new HttpError(503, 'No se pudo enviar el código. Intenta de nuevo en un momento.', 'otp_failed');
  phoneCodes.set(user.id, { code, expires: Date.now() + 10 * 60_000, tries: 0 });
}

export function confirmPhoneCode(user: User, code: string): User {
  const c = phoneCodes.get(user.id);
  if (!c || c.expires < Date.now()) throw badRequest('El código venció. Pide uno nuevo.');
  if (++c.tries > 5) {
    phoneCodes.delete(user.id);
    throw badRequest('Demasiados intentos. Pide un código nuevo.');
  }
  if (c.code !== code.trim()) throw badRequest('El código no coincide.');
  phoneCodes.delete(user.id);
  return db().update('users', user.id, { phoneVerified: true });
}
