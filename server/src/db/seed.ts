import bcrypt from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';
import { db, pool, schema } from './index.js';
import { PERMISSIONS } from '../lib/permissions.js';
import { seedStructure } from './seedStructure.js';
import { seedLibrary } from './seedLibrary.js';

/** Idempotent : peut être relancé sans créer de doublons. Ne crée AUCUNE donnée fictive d'élève ou de parent. */
export async function seed() {
  await db.insert(schema.permissions).values(Object.entries(PERMISSIONS).map(([code, label]) => ({ code, label }))).onConflictDoNothing();

  // Écoles, niveaux, classes et tarifs de test : voir seedStructure.ts (modifiables ensuite par l'administrateur).
  for (const line of await seedStructure()) console.log(line);
  for (const line of await seedLibrary()) console.log(line);

  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@enfantsbenis.example').toLowerCase();
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`);
  if (!exists) {
    const pwd = process.env.SEED_ADMIN_PASSWORD;
    if (!pwd) throw new Error('Définissez SEED_ADMIN_PASSWORD pour créer le Super administrateur.');
    await db.insert(schema.users).values({ email, passwordHash: await bcrypt.hash(pwd, 12), firstName: 'Super', lastName: 'Administrateur', role: 'SUPER_ADMIN' });
    console.log(`Super administrateur créé : ${email} — changez le mot de passe dès la première connexion.`);
  } else if (process.env.SEED_ADMIN_RESET === 'true') {
    // Récupération : réaligne le mot de passe sur SEED_ADMIN_PASSWORD (saisi par le propriétaire dans l'hébergeur) et lève un éventuel blocage.
    const pwd = process.env.SEED_ADMIN_PASSWORD;
    if (!pwd) throw new Error('Définissez SEED_ADMIN_PASSWORD pour réinitialiser le mot de passe.');
    await db.update(schema.users).set({ passwordHash: await bcrypt.hash(pwd, 12), failedLogins: 0, lockedUntil: null, active: true }).where(eq(schema.users.id, exists.id));
    console.log(`Mot de passe du Super administrateur réinitialisé : ${email}. Retirez SEED_ADMIN_RESET après connexion.`);
  }
}
import { fileURLToPath } from 'node:url';
import path from 'node:path';
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  seed().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
}
