import { useEffect, useState } from 'react';
import { api, setUnit } from './api';

/** Configuration publique : surface déployée (full | pi | backoffice) et réseau Pi. Aucun secret. */
export interface PublicConfig { surface: 'full' | 'pi' | 'backoffice'; unit: 'FCFA' | 'PI'; pi: { enabled: boolean; network: 'testnet' | 'mainnet'; sandbox: boolean } }
let cfgPromise: Promise<PublicConfig> | null = null;
export const loadConfig = () => (cfgPromise ??= api<PublicConfig>('/public/config').then((c) => { setUnit(c.unit); return c; }).catch((e) => { cfgPromise = null; throw e; }));
export function usePublicConfig() {
  const [cfg, setCfg] = useState<PublicConfig | null>(null);
  useEffect(() => { loadConfig().then(setCfg).catch(() => setCfg({ surface: 'full', unit: 'FCFA', pi: { enabled: false, network: 'testnet', sandbox: false } })); }, []);
  return cfg;
}

/* ─── SDK Pi : n'existe que dans le Pi Browser (ou le bac à sable du portail) ─── */
interface PiPaymentCallbacks {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error, payment?: unknown) => void;
}
interface PiSdk {
  init: (o: { version: string; sandbox?: boolean }) => void;
  authenticate: (scopes: string[], onIncomplete: (payment: { identifier: string }) => void) => Promise<{ accessToken: string }>;
  createPayment: (data: { amount: number; memo: string; metadata: Record<string, unknown> }, cb: PiPaymentCallbacks) => void;
}
declare global { interface Window { Pi?: PiSdk } }

let sdkPromise: Promise<PiSdk> | null = null;
export function loadPiSdk(sandbox: boolean): Promise<PiSdk> {
  return (sdkPromise ??= new Promise<PiSdk>((resolve, reject) => {
    const ready = () => { try { window.Pi!.init({ version: '2.0', sandbox }); resolve(window.Pi!); } catch (e) { reject(e); } };
    if (window.Pi) return ready();
    const s = document.createElement('script'); s.src = 'https://sdk.minepi.com/pi-sdk.js'; s.async = true;
    s.onload = ready; s.onerror = () => { sdkPromise = null; reject(new Error("Le SDK Pi n'a pas pu être chargé. Ouvrez cette application dans le Pi Browser.")); };
    document.head.appendChild(s);
  }));
}

/** Paiement trouvé « incomplet » : on ne transmet que son identifiant ; le serveur relit tout chez Pi. */
const onIncomplete = (p: { identifier: string }) => { void api('/pi/incomplete', { body: { paymentId: p.identifier } }).then(() => window.dispatchEvent(new Event('eb:finance-changed'))).catch(() => undefined); };

/** Connexion : seul le jeton d'accès part au serveur, qui le vérifie auprès de Pi. */
export async function piAuthenticate(cfg: PublicConfig): Promise<string> {
  const pi = await loadPiSdk(cfg.pi.sandbox);
  const auth = await pi.authenticate(['username', 'payments'], onIncomplete);
  return auth.accessToken;
}

/**
 * Paiement d'une facture en Pi. Le montant en Pi est calculé par le serveur ; chaque callback du SDK appelle le serveur,
 * et rien n'est considéré comme payé tant que /pi/complete n'a pas répondu OK.
 */
export async function piPay(cfg: PublicConfig, invoiceId: string, amountFcfa: number): Promise<'done' | 'cancelled'> {
  const pi = await loadPiSdk(cfg.pi.sandbox);
  await piAuthenticate(cfg); // demande la permission « payments » (et règle d'éventuels paiements incomplets)
  const it = await api<{ amount: number; memo: string; metadata: Record<string, unknown> }>('/pi/intents', { body: { invoiceId, amountFcfa } });
  return new Promise((resolve, reject) => {
    pi.createPayment({ amount: it.amount, memo: it.memo, metadata: it.metadata }, {
      onReadyForServerApproval: (paymentId) => { api('/pi/approve', { body: { paymentId } }).catch(reject); },
      onReadyForServerCompletion: (paymentId, txid) => { api('/pi/complete', { body: { paymentId, txid } }).then(() => resolve('done')).catch(reject); },
      onCancel: (paymentId) => { api('/pi/cancel', { body: { paymentId } }).catch(() => undefined).finally(() => resolve('cancelled')); },
      onError: (error) => reject(error),
    });
  });
}

export const fmtPi = (n: number) => `${Number(n.toFixed(7))}\u00A0Pi`;
export const piAmount = (fcfa: number, rate: number) => Math.ceil((fcfa / rate) * 1e7 - 1e-6) / 1e7;
