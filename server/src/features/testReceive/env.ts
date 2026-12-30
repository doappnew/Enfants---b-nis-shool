import { StrKey } from '@stellar/stellar-sdk';
import { config } from '../../config.js';

/** Réseau fixé en dur : aucune variable ne permet de viser Mainnet. */
export const TESTNET_LABEL = 'Pi Testnet';
export const TESTNET_HORIZON = 'https://api.testnet.minepi.com';
export const TESTNET_PASSPHRASE = 'Pi Testnet';
export const MAX_AMOUNT_PI = 1;
export const DEFAULT_AMOUNT_PI = 0.1;

/** Montant envoyé : TEST_RECEIVE_AMOUNT, 0,1 par défaut, jamais plus de 1 Test-Pi. */
export function receiveAmount(): number {
  const n = Number(process.env.TEST_RECEIVE_AMOUNT);
  const v = Number.isFinite(n) && n > 0 ? n : DEFAULT_AMOUNT_PI;
  return Math.min(Math.round(v * 1e7) / 1e7, MAX_AMOUNT_PI);
}

/** Phrase secrète du portefeuille : lue ici seulement, jamais renvoyée, journalisée ni stockée. */
export const readSeed = (): string => process.env.WALLET_PRIVATE_SEED ?? '';

/** Éteinte par défaut : il faut le drapeau, la clé API, une phrase secrète valide, et une instance Testnet. */
export function featureEnabled(): boolean {
  if (process.env.TEST_RECEIVE_ENABLED !== '1') return false;
  if (config.pi.network !== 'testnet') return false;
  if (!config.pi.apiKey) return false;
  return StrKey.isValidEd25519SecretSeed(readSeed());
}
