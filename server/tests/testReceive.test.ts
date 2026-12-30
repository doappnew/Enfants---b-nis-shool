import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import { sql, eq } from 'drizzle-orm';
import { resetDb, closeDb, makeUser } from './helpers.js';
import { db, pool, schema } from '../src/db/index.js';
import { signToken } from '../src/middleware/auth.js';
import { PiApiError, type PiPayment } from '../src/lib/piApi.js';
import { receive, recoverStuck, ReceiveError, SendSafeError, type Deps } from '../src/features/testReceive/service.js';
import { pgStore } from '../src/features/testReceive/store.js';
import { testReceiveRouter } from '../src/features/testReceive/routes.js';
import { receiveAmount, featureEnabled } from '../src/features/testReceive/env.js';

/** Tout est testé sans réseau : Pi et la chaîne sont remplacés par des faux injectés ; la base, elle, est réelle. */
let seq = 0; // identifiants Pi uniques d'un faux à l'autre, comme chez Pi
function fakes(opts: { network?: string; from?: string; sendMode?: 'ok' | 'safe' | 'uncertain'; completeErrors?: Array<string | null>; enabled?: boolean; createFails?: boolean } = {}) {
  const calls = { create: 0, cancel: [] as string[], complete: [] as string[], send: 0, get: 0 };
  const payments = new Map<string, PiPayment>();
  const completeErrors = [...(opts.completeErrors ?? [])];
  const deps: Deps = {
    enabled: () => opts.enabled ?? true, amount: () => 0.1, appName: 'TEST', store: pgStore(pool),
    pi: {
      async createPayment(b) {
        calls.create++; if (opts.createFails) throw new PiApiError(400, 'ongoing_payment_found', 'x');
        const p = { identifier: `pay_${++seq}`, user_uid: b.uid, amount: b.amount, memo: b.memo, metadata: b.metadata, from_address: opts.from ?? 'GAPP', to_address: 'GDEST', direction: 'app_to_user', created_at: '', network: opts.network ?? 'Pi Testnet',
          status: { developer_approved: false, transaction_verified: false, developer_completed: false, cancelled: false, user_cancelled: false }, transaction: null } as PiPayment;
        payments.set(p.identifier, p); return p;
      },
      async getPayment(id) { calls.get++; return payments.get(id)!; },
      async completePayment(id, txid) {
        calls.complete.push(txid);
        const e = completeErrors.shift(); if (e === 'already_completed') throw new PiApiError(400, 'already_completed', 'x'); if (e) throw new PiApiError(500, e, 'x');
        return payments.get(id)!;
      },
      async cancelPayment(id) { calls.cancel.push(id); return payments.get(id)!; },
    },
    sender: {
      address: () => 'GAPP',
      async send() { calls.send++; if (opts.sendMode === 'safe') throw new SendSafeError('prepare_failed'); if (opts.sendMode === 'uncertain') throw new Error('timeout'); return { txid: `tx_${calls.send}` }; },
    },
  };
  return { deps, calls, payments };
}
async function pioneer(name: string) {
  const u = await makeUser('PARENT', `${name}@example.com`, null);
  await db.update(schema.users).set({ piUid: `uid-${name}` }).where(eq(schema.users.id, u.id));
  return { id: u.id, piUid: `uid-${name}` };
}
const claimRow = async (userId: string) => (await pool.query('select * from test_receive_claims where user_id = $1', [userId])).rows[0];
const age = (userId: string) => pool.query("update test_receive_claims set updated_at = now() - interval '5 minutes' where user_id = $1", [userId]);

beforeEach(async () => {
  await resetDb();
  await pool.query('truncate test_receive_events, test_receive_claims cascade');
  await pool.query('update test_receive_settings set open = true, max_slots = 5');
});
afterAll(closeDb);

describe('Test de réception (A2U, Testnet)', () => {
  it('succès complet : réservé, envoyé, finalisé', async () => {
    const f = fakes(); const u = await pioneer('a');
    const c = await receive(f.deps, u);
    expect(c.status).toBe('complete'); expect(c.txid).toBe('tx_1'); expect(c.amountPi).toBe(0.1);
    expect(f.calls.send).toBe(1); expect(f.calls.complete).toEqual(['tx_1']);
    const ev = await pool.query('select step from test_receive_events order by id'); expect(ev.rows.map((r) => r.step)).toEqual(['reserve', 'paiement_cree', 'envoi', 'envoye', 'complete']);
  });

  it('une place déjà prise par ce compte est refusée, sans nouvel envoi', async () => {
    const f = fakes(); const u = await pioneer('a');
    await receive(f.deps, u);
    await expect(receive(f.deps, u)).rejects.toMatchObject({ code: 'ALREADY' });
    expect(f.calls.send).toBe(1); expect(f.calls.create).toBe(1);
  });

  it('complet à 5 : le sixième pionnier est refusé', async () => {
    const f = fakes();
    for (let i = 0; i < 5; i++) await receive(f.deps, await pioneer(`p${i}`));
    await expect(receive(f.deps, await pioneer('p5'))).rejects.toMatchObject({ code: 'FULL' });
    expect(f.calls.send).toBe(5);
  });

  it('fonction désactivée : rien n’est réservé ni envoyé', async () => {
    const f = fakes({ enabled: false });
    await expect(receive(f.deps, await pioneer('a'))).rejects.toMatchObject({ code: 'DISABLED' });
    expect(f.calls.create).toBe(0); expect((await pool.query('select count(*) from test_receive_claims')).rows[0].count).toBe('0');
  });

  it('elle est éteinte par défaut (drapeau, clé API et phrase secrète valide exigés)', () => {
    delete process.env.TEST_RECEIVE_ENABLED; expect(featureEnabled()).toBe(false);
    process.env.TEST_RECEIVE_ENABLED = '1'; process.env.WALLET_PRIVATE_SEED = 'pas-une-phrase-valide'; expect(featureEnabled()).toBe(false);
    delete process.env.TEST_RECEIVE_ENABLED; delete process.env.WALLET_PRIVATE_SEED;
  });

  it('le montant est plafonné à 1 Test-Pi et vaut 0,1 par défaut', () => {
    delete process.env.TEST_RECEIVE_AMOUNT; expect(receiveAmount()).toBe(0.1);
    process.env.TEST_RECEIVE_AMOUNT = '50'; expect(receiveAmount()).toBe(1);
    process.env.TEST_RECEIVE_AMOUNT = '0.25'; expect(receiveAmount()).toBe(0.25);
    process.env.TEST_RECEIVE_AMOUNT = 'abc'; expect(receiveAmount()).toBe(0.1);
    delete process.env.TEST_RECEIVE_AMOUNT;
  });

  it('réseau non Testnet : paiement annulé, rien envoyé, place libérée', async () => {
    const f = fakes({ network: 'Pi Network' }); const u = await pioneer('a');
    await expect(receive(f.deps, u)).rejects.toBeInstanceOf(ReceiveError);
    expect(f.calls.send).toBe(0); expect(f.calls.cancel).toHaveLength(1);
    expect((await claimRow(u.id)).status).toBe('echoue'); expect((await claimRow(u.id)).error_code).toBe('network_not_testnet');
    const again = fakes(); expect((await receive(again.deps, u)).status).toBe('complete'); // la place était libre
  });

  it('portefeuille différent : annulé avant tout envoi', async () => {
    const f = fakes({ from: 'GAUTRE' }); const u = await pioneer('a');
    await expect(receive(f.deps, u)).rejects.toBeInstanceOf(ReceiveError);
    expect(f.calls.send).toBe(0); expect(f.calls.cancel).toHaveLength(1); expect((await claimRow(u.id)).error_code).toBe('wallet_mismatch');
  });

  it('échec sûr (préparation impossible) : paiement annulé et place libérée', async () => {
    const f = fakes({ sendMode: 'safe' }); const u = await pioneer('a');
    await expect(receive(f.deps, u)).rejects.toBeInstanceOf(ReceiveError);
    expect(f.calls.cancel).toHaveLength(1); expect((await claimRow(u.id)).status).toBe('echoue');
    expect((await receive(fakes().deps, u)).status).toBe('complete');
  });

  it('échec de création du paiement Pi : place libérée', async () => {
    const f = fakes({ createFails: true }); const u = await pioneer('a');
    await expect(receive(f.deps, u)).rejects.toBeInstanceOf(ReceiveError);
    expect((await claimRow(u.id)).status).toBe('echoue');
  });

  it('résultat incertain : « a_verifier », jamais renvoyé, ni par le compte ni par la reprise', async () => {
    const f = fakes({ sendMode: 'uncertain' }); const u = await pioneer('a');
    const c = await receive(f.deps, u);
    expect(c.status).toBe('a_verifier'); expect(f.calls.send).toBe(1); expect(f.calls.cancel).toEqual([]);
    await expect(receive(f.deps, u)).rejects.toMatchObject({ code: 'ALREADY' });
    await age(u.id); await recoverStuck(f.deps);
    expect(f.calls.send).toBe(1); expect((await claimRow(u.id)).status).toBe('a_verifier');
    // la place reste occupée : elle n'est pas rendue tant que l'admin n'a pas vérifié
    const other = fakes(); expect((await receive(other.deps, await pioneer('b'))).status).toBe('complete');
  });

  it('finalisation idempotente : « already_completed » vaut succès', async () => {
    const f = fakes({ completeErrors: ['already_completed'] }); const u = await pioneer('a');
    expect((await receive(f.deps, u)).status).toBe('complete');
    expect(f.calls.complete).toHaveLength(1);
  });

  it('finalisation : 2 essais, puis la reprise automatique termine', async () => {
    const f = fakes({ completeErrors: ['x', 'x'] }); const u = await pioneer('a');
    expect((await receive(f.deps, u)).status).toBe('envoye'); expect(f.calls.complete).toHaveLength(2);
    await age(u.id); await recoverStuck(f.deps);
    expect((await claimRow(u.id)).status).toBe('complete'); expect(f.calls.send).toBe(1);
  });

  it('reprise : « envoi » avec txid chez Pi → finalisé ; sans txid → « a_verifier »', async () => {
    const f = fakes(); const a = await pioneer('a'); const b = await pioneer('b');
    // Cas 1 : un envoi bloqué dont Pi connaît la transaction
    let id = await f.deps.store.reserve(a.id, a.piUid, 0.1);
    await f.deps.store.setPayment(id, 'pay_x'); await f.deps.store.transition(id, ['reserve'], 'envoi');
    f.payments.set('pay_x', { identifier: 'pay_x', transaction: { txid: 'tx_pi', verified: true } } as PiPayment);
    await age(a.id); await recoverStuck(f.deps);
    expect(await claimRow(a.id)).toMatchObject({ status: 'complete', txid: 'tx_pi' });
    // Cas 2 : transaction inconnue de Pi
    id = await f.deps.store.reserve(b.id, b.piUid, 0.1);
    await f.deps.store.setPayment(id, 'pay_y'); await f.deps.store.transition(id, ['reserve'], 'envoi');
    f.payments.set('pay_y', { identifier: 'pay_y', transaction: null } as PiPayment);
    await age(b.id); await recoverStuck(f.deps);
    expect(await claimRow(b.id)).toMatchObject({ status: 'a_verifier' }); expect(f.calls.send).toBe(0);
  });

  it('reprise : « reserve » bloqué → paiement annulé, « echoue »', async () => {
    const f = fakes(); const a = await pioneer('a');
    const id = await f.deps.store.reserve(a.id, a.piUid, 0.1); await f.deps.store.setPayment(id, 'pay_z');
    await recoverStuck(f.deps); expect((await claimRow(a.id)).status).toBe('reserve'); // trop récent : on n'y touche pas
    await age(a.id); await recoverStuck(f.deps);
    expect((await claimRow(a.id)).status).toBe('echoue'); expect(f.calls.cancel).toEqual(['pay_z']);
  });

  it('un seul envoi à la fois sur toute l’application', async () => {
    const f = fakes(); const a = await pioneer('a'); const b = await pioneer('b');
    await f.deps.store.reserve(a.id, a.piUid, 0.1);
    await expect(receive(f.deps, b)).rejects.toMatchObject({ code: 'BUSY' });
    await expect(pool.query("insert into test_receive_claims (user_id, pi_uid, amount_pi) values ($1, 'z', 0.1)", [b.id])).rejects.toThrow(); // l'index unique le garantit aussi
  });

  it('applique les règles de la base : fermé, montant ≤ 1, fonction non appelable par anon/authenticated', async () => {
    const u = await pioneer('a');
    await pool.query('update test_receive_settings set open = false');
    await expect(receive(fakes().deps, u)).rejects.toMatchObject({ code: 'CLOSED' });
    await pool.query('update test_receive_settings set open = true');
    await expect(pool.query("insert into test_receive_claims (user_id, pi_uid, amount_pi) values ($1, 'z', 1.5)", [u.id])).rejects.toThrow();
    const rls = await pool.query("select relrowsecurity from pg_class where relname in ('test_receive_settings','test_receive_claims','test_receive_events')");
    expect(rls.rows.every((r) => r.relrowsecurity)).toBe(true);
  });
});

describe('Routes /api/test-receive', () => {
  const appWith = (deps: Deps, user: { id: string; role: string } | null) => {
    const a = express(); a.use(express.json());
    a.use((req, _res, next) => { if (user) (req as any).user = user; next(); });
    a.use('/api/test-receive', testReceiveRouter(deps));
    a.use((err: any, _req: any, res: any, _n: any) => res.status(err.status ?? 500).json({ error: err.message, code: err.code }));
    return a;
  };

  it('GET /status : places restantes et état, sans aucun secret', async () => {
    const f = fakes(); const u = await pioneer('a');
    const a = appWith(f.deps, { id: u.id, role: 'PARENT' });
    expect((await request(a).get('/api/test-receive/status')).body).toMatchObject({ enabled: true, open: true, remaining: 5, mine: null });
    const post = await request(a).post('/api/test-receive').send({ piUid: 'uid-pirate', amount: 1000 });
    expect(post.status).toBe(201); expect(post.body.mine).toMatchObject({ status: 'complete', amount: 0.1 });
    expect(JSON.stringify(post.body)).not.toMatch(/uid-|GAPP|GDEST|pay_/);
    expect((await claimRow(u.id)).pi_uid).toBe('uid-a'); // le destinataire vient de la base, pas du corps de la requête
    expect((await request(a).get('/api/test-receive/status')).body).toMatchObject({ remaining: 4, mine: { status: 'complete' } });
    expect((await request(a).post('/api/test-receive')).status).toBe(409);
  });

  it('désactivée : /status le dit et POST répond 404', async () => {
    const f = fakes({ enabled: false }); const u = await pioneer('a'); const a = appWith(f.deps, { id: u.id, role: 'PARENT' });
    expect((await request(a).get('/api/test-receive/status')).body).toMatchObject({ enabled: false, remaining: 0 });
    expect((await request(a).post('/api/test-receive')).status).toBe(404);
  });

  it('dans l’application réelle : connexion obligatoire, éteinte par défaut, /admin réservé au Super administrateur', async () => {
    const { api } = await import('./helpers.js');
    expect((await api().get('/api/test-receive/status')).status).toBe(401);
    const u = await makeUser('PARENT', 'p@example.com', null);
    const [sess] = await db.insert(schema.sessions).values({ userId: u.id, expiresAt: new Date(Date.now() + 3600_000) }).returning();
    const tok = signToken(u.id, sess.id);
    const r = await api().get('/api/test-receive/status').set('Authorization', `Bearer ${tok}`);
    expect(r.status).toBe(200); expect(r.body.enabled).toBe(false);
    expect((await api().get('/api/test-receive/admin').set('Authorization', `Bearer ${tok}`)).status).toBe(403);
  });
});
