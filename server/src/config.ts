import 'dotenv/config';
const isProd = process.env.NODE_ENV === 'production';
function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}
export const config = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: req('DATABASE_URL', 'postgres://postgres@localhost:5433/enfants_benis'),
  jwtSecret: req('JWT_SECRET', isProd ? undefined : 'dev-only-secret-change-me-dev-only-secret'),
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS ?? 12),
  clientOrigins: (process.env.CLIENT_ORIGINS ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  storageDir: process.env.STORAGE_DIR ?? './storage',
};
if (isProd && config.jwtSecret.length < 32) throw new Error('JWT_SECRET trop court (32 caractères minimum)');
