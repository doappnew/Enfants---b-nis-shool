import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/index.js';
import { runMigrations } from './db/migrate.js';
import { startTestReceiveRecovery } from './features/testReceive/index.js'; // test-receive

// Créer / mettre à jour les tables au démarrage si RUN_MIGRATIONS=true (une seule surface à la fois).
if (process.env.RUN_MIGRATIONS === 'true') { await runMigrations(); console.log('Migrations appliquées.'); }
// RUN_SEED=true : structure de l'école + Super administrateur (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD). Idempotent ; à retirer ensuite.
if (process.env.RUN_SEED === 'true') { const { seed } = await import('./db/seed.js'); await seed(); }

const app = createApp();
const server = app.listen(config.port, () => console.log(`UNIVERS SCOLAIRES « ENFANTS BÉNIS » — API sur le port ${config.port}`));
const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
startTestReceiveRecovery(); // test-receive
process.on('SIGTERM', stop); process.on('SIGINT', stop);
