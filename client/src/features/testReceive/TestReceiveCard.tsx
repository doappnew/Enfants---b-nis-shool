import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { api, errMsg } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { useLang } from '../../i18n';
import { Alert, Button, Card } from '../../components/ui';

interface Status { enabled: boolean; open: boolean; remaining: number; maxSlots: number; mine: { status: string; amount: number; txid: string | null } | null }

const TXT = {
  fr: {
    title: 'Test de réception', intro: "L'application vous envoie quelques Test-Pi pour vérifier que la réception fonctionne. Ce n'est pas un paiement de votre part, et ce ne sont pas de vrais Pi (Testnet).",
    left: (n: number, m: number) => `Places restantes : ${n} sur ${m}`, btn: 'Recevoir mes Test-Pi', busy: 'Envoi en cours…', closed: 'Le test est fermé.', full: 'Toutes les places sont prises.',
    state: { reserve: 'Demande en cours…', envoi: 'Envoi en cours…', envoye: 'Envoyé, finalisation en cours…', complete: 'Reçu : vos Test-Pi ont été envoyés.', echoue: 'La demande a échoué. Vous pouvez réessayer.', a_verifier: "Votre demande est en cours de vérification par l'administrateur. Ne la refaites pas." } as Record<string, string>,
    sent: (a: number) => `Montant : ${a} Test-Pi`,
  },
  en: {
    title: 'Receiving test', intro: 'The app sends you a few Test-Pi to check that receiving works. This is not a payment from you, and these are not real Pi (Testnet).',
    left: (n: number, m: number) => `Places left: ${n} of ${m}`, btn: 'Receive my Test-Pi', busy: 'Sending…', closed: 'The test is closed.', full: 'All places are taken.',
    state: { reserve: 'Request in progress…', envoi: 'Sending…', envoye: 'Sent, finishing…', complete: 'Received: your Test-Pi have been sent.', echoue: 'The request failed. You can try again.', a_verifier: 'Your request is being checked by the administrator. Do not repeat it.' } as Record<string, string>,
    sent: (a: number) => `Amount: ${a} Test-Pi`,
  },
};

/** Bloc « Test de réception » du Profil (Testnet). Ne s'affiche que si la fonction est active sur le serveur. */
export function TestReceiveCard() {
  const lang = useLang(); const x = TXT[lang];
  const st = useAsync(() => api<Status>('/test-receive/status'));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const s = st.data;
  if (!s || !s.enabled) return null;
  const mine = s.mine; const done = !!mine && mine.status !== 'echoue';
  const canAsk = s.open && !done && s.remaining > 0;
  const go = async () => {
    setBusy(true); setErr('');
    try { await api('/test-receive', { method: 'POST', body: {} }); } catch (e) { setErr(errMsg(e)); }
    setBusy(false); st.reload();
  };
  return (
    <Card>
      <h2 className="flex items-center gap-2 text-lg font-bold text-navy-800"><FlaskConical className="h-5 w-5 text-gold-600" aria-hidden />{x.title}</h2>
      <p className="mt-2 text-sm text-slate-600">{x.intro}</p>
      <p className="mt-3 text-sm font-semibold text-navy-800">{x.left(s.remaining, s.maxSlots)}</p>
      {mine && <div className="mt-3"><Alert kind={mine.status === 'complete' ? 'success' : mine.status === 'echoue' ? 'error' : 'info'}>{x.state[mine.status] ?? mine.status} {mine.status === 'complete' ? x.sent(mine.amount) : ''}</Alert></div>}
      {err && <div className="mt-3"><Alert>{err}</Alert></div>}
      {canAsk && <Button className="mt-4 w-full sm:w-auto" busy={busy} onClick={go}>{busy ? x.busy : x.btn}</Button>}
      {!canAsk && !done && <p className="mt-3 text-sm text-slate-500">{!s.open ? x.closed : x.full}</p>}
    </Card>
  );
}
