import bcrypt from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';
import { db, pool, schema } from './index.js';
import { PERMISSIONS } from '../lib/permissions.js';
import { seedDefaultLevels } from '../lib/structure.js';

/** Idempotent : peut être relancé sans créer de doublons. Ne crée AUCUNE donnée fictive d'élève ou de parent. */
export async function seed() {
  await db.insert(schema.permissions).values(Object.entries(PERMISSIONS).map(([code, label]) => ({ code, label }))).onConflictDoNothing();

  let [school] = await db.select().from(schema.schools).where(eq(schema.schools.code, 'EB1'));
  if (!school) {
    [school] = await db.insert(schema.schools).values({
      code: 'EB1', name: 'Complexe scolaire Enfants Bénis',
    }).returning();
  }
  await seedDefaultLevels(school.id);

  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@enfantsbenis.example').toLowerCase();
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`);
  if (!exists) {
    const pwd = process.env.SEED_ADMIN_PASSWORD;
    if (!pwd) throw new Error('Définissez SEED_ADMIN_PASSWORD pour créer le Super administrateur.');
    await db.insert(schema.users).values({ email, passwordHash: await bcrypt.hash(pwd, 12), firstName: 'Super', lastName: 'Administrateur', role: 'SUPER_ADMIN' });
    console.log(`Super administrateur créé : ${email} — changez le mot de passe dès la première connexion.`);
  }
}
import { fileURLToPath } from 'node:url';
import path from 'node:path';
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  seed().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
}
