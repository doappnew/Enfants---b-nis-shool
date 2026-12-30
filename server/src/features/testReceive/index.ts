/**
 * « Test de réception » (Testnet uniquement). Point d'entrée UNIQUE de la fonction :
 * pour la retirer, supprimer ce dossier, le dossier client/src/features/testReceive, et les lignes marquées
 * « test-receive » dans app.ts, index.ts, main.tsx et Layouts.tsx (voir docs/TEST_RECEPTION.md).
 */
import type { Express } from 'express';
import { config } from '../../config.js';
import { pool } from '../../db/index.js';
import * as piApi from '../../lib/piApi.js';
import { featureEnabled, receiveAmount } from './env.js';
import { pgStore } from './store.js';
import { stellarSender } from './stellar.js';
import { testReceiveRouter } from './routes.js';
import { recoverStuck, type Deps } from './service.js';

export function defaultDeps(): Deps {
  return {
    enabled: featureEnabled, amount: receiveAmount, appName: 'UNIVERS SCOLAIRES ENFANTS BENIS',
    store: pgStore(pool), sender: stellarSender(),
    pi: {
      createPayment: (payment) => piApi.createPayment(payment),
      getPayment: piApi.getPayment, completePayment: piApi.completePayment, cancelPayment: piApi.cancelPayment,
    },
    log: (step, code) => console.log(`[test-receive] ${step}${code ? ` ${code}` : ''}`), // étape + code seulement
  };
}

/** À appeler APRÈS l'authentification de /api. */
export function mountTestReceive(app: Express, deps: Deps = defaultDeps()) {
  app.use('/api/test-receive', testReceiveRouter(deps));
}

let timer: NodeJS.Timeout | null = null;
/** Reprise automatique toutes les 60 s (uniquement si la fonction est active). */
export function startTestReceiveRecovery(deps: Deps = defaultDeps()) {
  if (timer || !deps.enabled() || config.pi.network !== 'testnet') return;
  let running = false;
  timer = setInterval(() => { if (running) return; running = true; recoverStuck(deps).catch(() => deps.log?.('recover_error')).finally(() => { running = false; }); }, 60_000);
  timer.unref();
}
