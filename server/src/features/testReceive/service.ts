import { PiApiError, type PiPayment } from '../../lib/piApi.js';
import { TESTNET_LABEL } from './env.js';

export type ClaimStatus = 'reserve' | 'envoi' | 'envoye' | 'complete' | 'echoue' | 'a_verifier';
export interface Claim { id: string; userId: string; piUid: string; amountPi: number; paymentId: string | null; txid: string | null; status: ClaimStatus; errorCode: string | null; createdAt: Date; updatedAt: Date }

/** Rien n'est parti : on peut annuler le paiement Pi et libérer la place. Toute autre erreur d'envoi est « incertaine ». */
export class SendSafeError extends Error { constructor(public code: string) { super(code); } }
/** Erreur métier de réservation (traduite en réponse HTTP par la route). */
export class ReceiveError extends Error { constructor(public code: 'DISABLED' | 'CLOSED' | 'ALREADY' | 'FULL' | 'BUSY' | 'NO_PI_ACCOUNT' | 'UNAVAILABLE') { super(code); } }

export interface Store {
  reserve(userId: string, piUid: string, amount: number): Promise<string>; // lève ReceiveError
  get(id: string): Promise<Claim | null>;
  setPayment(id: string, paymentId: string): Promise<void>;
  /** Transition conditionnelle : ne change rien si le statut a déjà bougé (retour false). */
  transition(id: string, from: ClaimStatus[], to: ClaimStatus, patch?: { txid?: string; errorCode?: string | null }): Promise<boolean>;
  event(id: string, step: string, errorCode?: string | null): Promise<void>;
  stuck(olderThanMs: number): Promise<Claim[]>;
  summary(userId: string): Promise<{ open: boolean; maxSlots: number; used: number; mine: Claim | null }>;
}
export interface PiClient {
  createPayment(body: { amount: number; memo: string; metadata: Record<string, unknown>; uid: string }): Promise<PiPayment>;
  getPayment(id: string): Promise<PiPayment>;
  completePayment(id: string, txid: string): Promise<PiPayment>;
  cancelPayment(id: string): Promise<PiPayment>;
}
export interface Sender {
  /** Adresse publique G… du portefeuille de l'application. */
  address(): string;
  /** Envoie la transaction ; retourne le txid. SendSafeError = rien n'est parti ; toute autre erreur = résultat incertain. */
  send(a: { to: string; amount: string; memo: string }): Promise<{ txid: string }>;
}
export interface Deps { enabled(): boolean; amount(): number; appName: string; store: Store; pi: PiClient; sender: Sender; log?: (step: string, code?: string) => void }

const piCode = (e: unknown) => (e instanceof PiApiError ? (e.piCode ?? `http_${e.status}`) : 'error');

/** Annule le paiement chez Pi (au mieux) puis libère la place. */
async function failSafely(d: Deps, c: { id: string; paymentId: string | null }, from: ClaimStatus[], code: string) {
  if (c.paymentId) { try { await d.pi.cancelPayment(c.paymentId); } catch (e) { d.log?.('cancel', piCode(e)); } }
  await d.store.transition(c.id, from, 'echoue', { errorCode: code });
  await d.store.event(c.id, 'echoue', code);
  d.log?.('echoue', code);
}

/** Finalise chez Pi (2 essais). « already_completed » vaut succès. Retourne true si la demande est passée à « complete ». */
export async function finalize(d: Deps, claimId: string, paymentId: string, txid: string): Promise<boolean> {
  for (let i = 0; i < 2; i++) {
    try { await d.pi.completePayment(paymentId, txid); break; }
    catch (e) {
      if (e instanceof PiApiError && (e.piCode === 'already_completed' || /already.?complete/i.test(e.piCode ?? ''))) break;
      d.log?.('complete', piCode(e));
      if (i === 1) { await d.store.event(claimId, 'complete_retry', piCode(e)); return false; } // reste « envoye » : la reprise automatique réessaiera
    }
  }
  await d.store.transition(claimId, ['envoye', 'envoi'], 'complete');
  await d.store.event(claimId, 'complete');
  d.log?.('complete');
  return true;
}

export async function receive(d: Deps, user: { id: string; piUid: string | null }): Promise<Claim> {
  if (!d.enabled()) throw new ReceiveError('DISABLED');
  if (!user.piUid) throw new ReceiveError('NO_PI_ACCOUNT');
  // 1. Place réservée de façon atomique (fonction SQL) ; le pi_uid vient de la base, jamais du navigateur.
  const id = await d.store.reserve(user.id, user.piUid, d.amount());
  const claim = await d.store.get(id);
  if (!claim) throw new ReceiveError('UNAVAILABLE');
  // 2. Paiement A2U chez Pi.
  let payment: PiPayment;
  try {
    payment = await d.pi.createPayment({ amount: claim.amountPi, memo: `Test de reception ${d.appName}`, metadata: { type: 'test_receive', claimId: id }, uid: claim.piUid });
  } catch (e) {
    await failSafely(d, { id, paymentId: null }, ['reserve'], `create_${piCode(e)}`);
    throw new ReceiveError('UNAVAILABLE');
  }
  await d.store.setPayment(id, payment.identifier);
  await d.store.event(id, 'paiement_cree');
  // 3. Réseau Testnet obligatoire, adresse de destination présente, bon destinataire et bon montant.
  const okNet = payment.network === TESTNET_LABEL && !!payment.to_address && payment.user_uid === claim.piUid
    && Math.abs(Number(payment.amount) - claim.amountPi) < 1e-9 && payment.direction === 'app_to_user';
  if (!okNet) {
    await failSafely(d, { id, paymentId: payment.identifier }, ['reserve'], payment.network !== TESTNET_LABEL ? 'network_not_testnet' : 'payment_mismatch');
    throw new ReceiveError('UNAVAILABLE');
  }
  // 4. Envoi sur la chaîne. Le portefeuille de l'application doit être l'expéditeur du paiement Pi.
  await d.store.transition(id, ['reserve'], 'envoi');
  await d.store.event(id, 'envoi');
  if (payment.from_address && payment.from_address !== d.sender.address()) {
    await failSafely(d, { id, paymentId: payment.identifier }, ['envoi'], 'wallet_mismatch');
    throw new ReceiveError('UNAVAILABLE');
  }
  let txid: string;
  try {
    ({ txid } = await d.sender.send({ to: payment.to_address, amount: claim.amountPi.toFixed(7), memo: payment.identifier }));
  } catch (e) {
    if (e instanceof SendSafeError) { await failSafely(d, { id, paymentId: payment.identifier }, ['envoi'], e.code); throw new ReceiveError('UNAVAILABLE'); }
    // RÈGLE D'OR : résultat incertain → aucune nouvelle tentative, vérification manuelle.
    await d.store.transition(id, ['envoi'], 'a_verifier', { errorCode: 'send_uncertain' });
    await d.store.event(id, 'a_verifier', 'send_uncertain');
    d.log?.('a_verifier', 'send_uncertain');
    return (await d.store.get(id))!;
  }
  // 5. txid enregistré, puis finalisation chez Pi.
  await d.store.transition(id, ['envoi'], 'envoye', { txid });
  await d.store.event(id, 'envoye');
  await finalize(d, id, payment.identifier, txid);
  return (await d.store.get(id))!;
}

/** Reprise automatique des demandes bloquées (appelée toutes les 60 s). Ne renvoie JAMAIS de transaction. */
export async function recoverStuck(d: Deps, olderThanMs = 60_000): Promise<number> {
  let n = 0;
  for (const c of await d.store.stuck(olderThanMs)) {
    try {
      if (c.status === 'envoye' && c.txid && c.paymentId) { await finalize(d, c.id, c.paymentId, c.txid); n++; }
      else if (c.status === 'envoi') {
        let txid: string | null = null;
        if (c.paymentId) { try { txid = (await d.pi.getPayment(c.paymentId)).transaction?.txid ?? null; } catch (e) { d.log?.('recover_get', piCode(e)); } }
        if (txid && c.paymentId) { await d.store.transition(c.id, ['envoi'], 'envoye', { txid }); await finalize(d, c.id, c.paymentId, txid); }
        else { await d.store.transition(c.id, ['envoi'], 'a_verifier', { errorCode: 'recovery_no_txid' }); await d.store.event(c.id, 'a_verifier', 'recovery_no_txid'); }
        n++;
      } else if (c.status === 'reserve') { await failSafely(d, { id: c.id, paymentId: c.paymentId }, ['reserve'], 'recovery_reserve'); n++; }
    } catch (e) { d.log?.('recover_error', (e as Error).name); }
  }
  return n;
}
