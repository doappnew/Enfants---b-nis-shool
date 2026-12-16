import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { ah, badRequest, parse, HttpError } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { authenticate, COOKIE, signToken } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/security.js';
import { config } from '../config.js';

export const authRouter = Router();

const password = z.string().min(8, 'au moins 8 caractères').max(100)
  .regex(/[A-Za-z]/, 'doit contenir une lettre').regex(/\d/, 'doit contenir un chiffre');
const email = z.string().trim().toLowerCase().email('adresse e-mail invalide').max(255);
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

const cookieOpts = {
  httpOnly: true, secure: config.isProd, sameSite: 'lax' as const,
  maxAge: config.sessionTtlHours * 3600 * 1000, path: '/',
};

async function startSession(req: import('express').Request, res: import('express').Response, userId: string) {
  const [s] = await db.insert(schema.sessions).values({
    userId, userAgent: req.headers['user-agent']?.slice(0, 250), ip: req.ip,
    expiresAt: new Date(Date.now() + config.sessionTtlHours * 3600 * 1000),
  }).returning();
  const token = signToken(userId, s.id);
  res.cookie(COOKIE, token, cookieOpts);
  return token;
}

export function publicUser(u: typeof schema.users.$inferSelect) {
  return { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, phone: u.phone, role: u.role, schoolId: u.schoolId, locale: u.locale };
}

authRouter.post('/register', loginLimiter(20), ah(async (req, res) => {
  const d = parse(z.object({
    email, password, firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
    phone: z.string().trim().max(30).optional(), address: z.string().trim().max(250).optional(),
    profession: z.string().trim().max(120).optional(),
  }), req.body);
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${d.email}`);
  if (exists) throw new HttpError(409, 'Un compte existe déjà avec cette adresse e-mail.', 'EMAIL_TAKEN');
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(schema.users).values({
      email: d.email, passwordHash: await bcrypt.hash(d.password, 12), firstName: d.firstName, lastName: d.lastName,
      phone: d.phone, role: 'PARENT',
    }).returning();
    await tx.insert(schema.parents).values({ userId: u.id, address: d.address, profession: d.profession });
    return u;
  });
  await audit(req, 'auth.register', { entity: 'user', entityId: user.id, userId: user.id });
  await startSession(req, res, user.id);
  res.status(201).json({ user: publicUser(user) });
}));

authRouter.post('/login', loginLimiter(15), ah(async (req, res) => {
  const d = parse(z.object({ email, password: z.string().min(1).max(100) }), req.body);
  const [u] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${d.email}`);
  const bad = new HttpError(401, 'Adresse e-mail ou mot de passe incorrect.', 'BAD_CREDENTIALS');
  if (!u) { await bcrypt.compare(d.password, DUMMY_HASH); throw bad; }
  if (u.lockedUntil && u.lockedUntil > new Date()) {
    throw new HttpError(423, 'Compte temporairement verrouillé après plusieurs échecs. Réessayez dans 15 minutes.', 'LOCKED');
  }
  const ok = await bcrypt.compare(d.password, u.passwordHash);
  if (!ok) {
    const fails = u.failedLogins + 1;
    await db.update(schema.users).set({
      failedLogins: fails >= 5 ? 0 : fails,
      lockedUntil: fails >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
    }).where(eq(schema.users.id, u.id));
    await audit(req, 'auth.login_failed', { userId: u.id, entity: 'user', entityId: u.id, schoolId: u.schoolId });
    throw bad;
  }
  if (!u.active) throw new HttpError(403, "Ce compte est désactivé. Contactez l'établissement.", 'DISABLED');
  await db.update(schema.users).set({ failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, u.id));
  const token = await startSession(req, res, u.id);
  await audit(req, 'auth.login', { userId: u.id, entity: 'user', entityId: u.id, schoolId: u.schoolId });
  res.json({ user: publicUser(u), token });
}));

authRouter.post('/logout', authenticate, ah(async (req, res) => {
  await db.update(schema.sessions).set({ revokedAt: new Date() }).where(eq(schema.sessions.id, req.user!.sessionId));
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
}));

authRouter.get('/me', authenticate, ah(async (req, res) => {
  const u = req.user!;
  const schools = u.schoolIds === null
    ? await db.select({ id: schema.schools.id, name: schema.schools.name, code: schema.schools.code }).from(schema.schools)
    : u.schoolIds.length
      ? await db.select({ id: schema.schools.id, name: schema.schools.name, code: schema.schools.code }).from(schema.schools).where(sql`${schema.schools.id} in ${u.schoolIds}`)
      : [];
  res.json({
    user: { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: u.role, schoolId: u.schoolId },
    permissions: [...u.perms], schools,
  });
}));

authRouter.post('/forgot-password', loginLimiter(10), ah(async (req, res) => {
  const d = parse(z.object({ email }), req.body);
  const [u] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${d.email}`);
  let devToken: string | undefined;
  if (u && u.active) {
    const raw = crypto.randomBytes(32).toString('hex');
    await db.insert(schema.passwordResetTokens).values({
      userId: u.id, tokenHash: crypto.createHash('sha256').update(raw).digest('hex'),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    // TODO(production) : brancher un service d'e-mail/SMS ; le lien contient `raw`.
    if (!config.isProd) { devToken = raw; console.log(`[reset-password] ${u.email} → /reinitialiser?token=${raw}`); }
    await audit(req, 'auth.forgot_password', { userId: u.id, entity: 'user', entityId: u.id });
  }
  // Réponse identique que le compte existe ou non (pas d'énumération de comptes).
  res.json({ ok: true, message: 'Si un compte correspond, un lien de réinitialisation a été envoyé.', ...(devToken ? { devToken } : {}) });
}));

authRouter.post('/reset-password', loginLimiter(10), ah(async (req, res) => {
  const d = parse(z.object({ token: z.string().min(10).max(200), password }), req.body);
  const hash = crypto.createHash('sha256').update(d.token).digest('hex');
  const [t] = await db.select().from(schema.passwordResetTokens)
    .where(and(eq(schema.passwordResetTokens.tokenHash, hash), isNull(schema.passwordResetTokens.usedAt)));
  if (!t || t.expiresAt < new Date()) throw badRequest('Lien invalide ou expiré. Refaites une demande.');
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ passwordHash: await bcrypt.hash(d.password, 12), failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, t.userId));
    await tx.update(schema.passwordResetTokens).set({ usedAt: new Date() }).where(eq(schema.passwordResetTokens.id, t.id));
    await tx.update(schema.sessions).set({ revokedAt: new Date() }).where(and(eq(schema.sessions.userId, t.userId), isNull(schema.sessions.revokedAt)));
  });
  await audit(req, 'auth.reset_password', { userId: t.userId, entity: 'user', entityId: t.userId });
  res.json({ ok: true });
}));

