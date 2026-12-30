import type pg from 'pg';
import { ReceiveError, type Claim, type ClaimStatus, type Store } from './service.js';

type Row = { id: string; user_id: string; pi_uid: string; amount_pi: string; payment_id: string | null; txid: string | null; status: ClaimStatus; error_code: string | null; created_at: Date; updated_at: Date };
const toClaim = (r: Row): Claim => ({ id: r.id, userId: r.user_id, piUid: r.pi_uid, amountPi: Number(r.amount_pi), paymentId: r.payment_id, txid: r.txid, status: r.status, errorCode: r.error_code, createdAt: r.created_at, updatedAt: r.updated_at });
const CODES: Record<string, ReceiveError['code']> = { TR_CLOSED: 'CLOSED', TR_ALREADY: 'ALREADY', TR_FULL: 'FULL', TR_BUSY: 'BUSY' };

/** Accès SQL direct (clé de service du serveur). Les journaux ne reçoivent jamais de secret : seulement une étape et un code. */
export function pgStore(pool: pg.Pool): Store {
  return {
    async reserve(userId, piUid, amount) {
      try {
        const r = await pool.query<{ id: string }>('select reserve_test_receive($1::uuid, $2::text, $3::numeric) as id', [userId, piUid, amount]);
        return r.rows[0].id;
      } catch (e) {
        const msg = (e as { message?: string }).message ?? '';
        const code = (e as { code?: string }).code;
        const hit = Object.keys(CODES).find((k) => msg.includes(k));
        if (hit) throw new ReceiveError(CODES[hit]);
        if (code === '23505') throw new ReceiveError(/in_flight/.test((e as { constraint?: string }).constraint ?? '') ? 'BUSY' : 'ALREADY'); // course perdue contre un autre envoi
        throw e;
      }
    },
    async get(id) { const r = await pool.query<Row>('select * from test_receive_claims where id = $1', [id]); return r.rows[0] ? toClaim(r.rows[0]) : null; },
    async setPayment(id, paymentId) { await pool.query('update test_receive_claims set payment_id = $2, updated_at = now() where id = $1', [id, paymentId]); },
    async transition(id, from, to, patch = {}) {
      const r = await pool.query(
        `update test_receive_claims set status = $3, txid = coalesce($4, txid), error_code = coalesce($5, error_code), updated_at = now() where id = $1 and status = any($2::text[])`,
        [id, from, to, patch.txid ?? null, patch.errorCode ?? null]);
      return (r.rowCount ?? 0) > 0;
    },
    async event(id, step, errorCode = null) { await pool.query('insert into test_receive_events (claim_id, step, error_code) values ($1, $2, $3)', [id, step, errorCode]); },
    async stuck(olderThanMs) {
      const r = await pool.query<Row>(
        `select * from test_receive_claims where status in ('reserve','envoi','envoye') and updated_at < now() - ($1::int * interval '1 millisecond') order by created_at`, [olderThanMs]);
      return r.rows.map(toClaim);
    },
    async summary(userId) {
      const s = await pool.query<{ open: boolean; max_slots: number }>('select open, max_slots from test_receive_settings where id = 1');
      const used = await pool.query<{ n: string }>("select count(*) as n from test_receive_claims where status <> 'echoue'");
      const mine = await pool.query<Row>("select * from test_receive_claims where user_id = $1 order by (status = 'echoue'), created_at desc limit 1", [userId]);
      return { open: s.rows[0]?.open ?? false, maxSlots: s.rows[0]?.max_slots ?? 0, used: Number(used.rows[0].n), mine: mine.rows[0] ? toClaim(mine.rows[0]) : null };
    },
  };
}
