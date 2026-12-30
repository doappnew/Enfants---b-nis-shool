import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { eq } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { ah, HttpError, forbidden } from '../../lib/errors.js';
import { receive, ReceiveError, type Claim, type Deps } from './service.js';

const MESSAGES: Record<ReceiveError['code'], [number, string]> = {
  DISABLED: [404, "Le test de réception n'est pas disponible."],
  CLOSED: [409, 'Le test de réception est fermé.'],
  ALREADY: [409, 'Vous avez déjà participé au test de réception.'],
  FULL: [409, 'Les 5 places du test sont prises.'],
  BUSY: [409, 'Un envoi est en cours. Réessayez dans une minute.'],
  NO_PI_ACCOUNT: [403, 'Connectez-vous avec votre compte Pi pour participer.'],
  UNAVAILABLE: [502, "L'envoi n'a pas pu être fait. Vous pourrez réessayer."],
};
/** Vue publique d'une demande : jamais de clé, de phrase secrète ni de détail technique. */
const mine = (c: Claim | null) => (c ? { status: c.status, amount: c.amountPi, txid: c.status === 'complete' ? c.txid : null } : null);

export function testReceiveRouter(d: Deps) {
  const r = Router();
  r.use(rateLimit({ windowMs: 60_000, limit: process.env.NODE_ENV === 'test' ? 1000 : 10, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => req.user?.id ?? 'anon', validate: false, message: { error: 'Trop de requêtes. Réessayez dans une minute.' } }));

  r.get('/status', ah(async (req, res) => {
    if (!d.enabled()) return res.json({ enabled: false, open: false, remaining: 0, maxSlots: 0, mine: null });
    const s = await d.store.summary(req.user!.id);
    res.json({ enabled: true, open: s.open, remaining: Math.max(0, s.maxSlots - s.used), maxSlots: s.maxSlots, mine: mine(s.mine) });
  }));

  r.post('/', ah(async (req, res) => {
    const [u] = await db.select({ id: schema.users.id, piUid: schema.users.piUid }).from(schema.users).where(eq(schema.users.id, req.user!.id));
    if (!u) throw forbidden();
    try {
      const claim = await receive(d, { id: u.id, piUid: u.piUid }); // pi_uid lu en base : le corps de la requête est ignoré
      res.status(201).json({ mine: mine(claim) });
    } catch (e) {
      if (e instanceof ReceiveError) { const [status, msg] = MESSAGES[e.code]; throw new HttpError(status, msg, `TEST_RECEIVE_${e.code}`); }
      throw e;
    }
  }));

  /** Réservé au Super administrateur : suivi des demandes (dont « a_verifier » à contrôler à la main). */
  r.get('/admin', ah(async (req, res) => {
    if (req.user!.role !== 'SUPER_ADMIN') throw forbidden();
    const s = await d.store.summary(req.user!.id);
    const { pool } = await import('../../db/index.js');
    const rows = await pool.query(`select c.id, c.status, c.error_code, c.amount_pi, c.payment_id, c.txid, c.created_at, c.updated_at, u.pi_username
      from test_receive_claims c join users u on u.id = c.user_id order by c.created_at desc limit 50`);
    res.json({ enabled: d.enabled(), open: s.open, maxSlots: s.maxSlots, used: s.used, claims: rows.rows });
  }));
  return r;
}
