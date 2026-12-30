import { Asset, Horizon, Keypair, Memo, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { SendSafeError, type Sender } from './service.js';
import { TESTNET_HORIZON, TESTNET_PASSPHRASE, readSeed } from './env.js';

const SUBMIT_TIMEOUT_MS = 30_000; // reste sous la minute : la reprise automatique ne doit pas croiser un envoi en cours

/** Envoi réel sur Pi Testnet (Horizon fixé en dur). La phrase secrète n'est lue qu'ici, au moment de signer. */
export function stellarSender(): Sender {
  const keypair = () => Keypair.fromSecret(readSeed());
  return {
    address: () => keypair().publicKey(),
    async send({ to, amount, memo }) {
      let tx;
      const server = new Horizon.Server(TESTNET_HORIZON);
      try {
        const kp = keypair();
        const account = await server.loadAccount(kp.publicKey());
        const fee = String(await server.fetchBaseFee());
        tx = new TransactionBuilder(account, { fee, networkPassphrase: TESTNET_PASSPHRASE })
          .addOperation(Operation.payment({ destination: to, asset: Asset.native(), amount }))
          .addMemo(Memo.text(memo))
          .setTimeout(180)
          .build();
        tx.sign(kp);
      } catch { throw new SendSafeError('prepare_failed'); } // aucune transaction n'a quitté le serveur
      try {
        const r = await Promise.race([
          server.submitTransaction(tx),
          new Promise<never>((_, ko) => setTimeout(() => ko(new Error('submit_timeout')), SUBMIT_TIMEOUT_MS)),
        ]);
        return { txid: (r as { hash: string }).hash };
      } catch (e) {
        // Horizon répond 400 avec des codes de résultat : la transaction a été refusée, rien n'est livré.
        const resp = (e as { response?: { status?: number; data?: { extras?: { result_codes?: unknown } } } }).response;
        if (resp?.status === 400 && resp.data?.extras?.result_codes) throw new SendSafeError('tx_rejected');
        throw new Error('send_uncertain'); // réseau coupé, délai dépassé… : on ne sait pas si la transaction est partie
      }
    },
  };
}
