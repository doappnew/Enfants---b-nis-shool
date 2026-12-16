import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/index.js';

const app = createApp();
const server = app.listen(config.port, () => console.log(`ENFANTS BÉNIS Schools — API sur le port ${config.port}`));
const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', stop); process.on('SIGINT', stop);
