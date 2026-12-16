import { sql } from 'drizzle-orm';
import { db, schema, type DB } from '../db/index.js';

type Tx = Parameters<Parameters<DB['transaction']>[0]>[0];

export const DEFAULT_LEVELS: { order: 'MATERNEL' | 'PRIMAIRE' | 'SECONDAIRE_GENERAL' | 'TECHNIQUE_PROFESSIONNEL'; code: string; name: string }[] = [
  { order: 'MATERNEL', code: 'PS', name: 'Petite section' },
  { order: 'MATERNEL', code: 'MS', name: 'Moyenne section' },
  { order: 'MATERNEL', code: 'GS', name: 'Grande section' },
  { order: 'PRIMAIRE', code: 'CI', name: 'CI' },
  { order: 'PRIMAIRE', code: 'CP', name: 'CP' },
  { order: 'PRIMAIRE', code: 'CE1', name: 'CE1' },
  { order: 'PRIMAIRE', code: 'CE2', name: 'CE2' },
  { order: 'PRIMAIRE', code: 'CM1', name: 'CM1' },
  { order: 'PRIMAIRE', code: 'CM2', name: 'CM2' },
  { order: 'SECONDAIRE_GENERAL', code: '6E', name: '6ème (Collège)' },
  { order: 'SECONDAIRE_GENERAL', code: '5E', name: '5ème (Collège)' },
  { order: 'SECONDAIRE_GENERAL', code: '4E', name: '4ème (Collège)' },
  { order: 'SECONDAIRE_GENERAL', code: '3E', name: '3ème (Collège)' },
  { order: 'SECONDAIRE_GENERAL', code: '2NDE', name: 'Seconde (Lycée)' },
  { order: 'SECONDAIRE_GENERAL', code: '1ERE', name: 'Première (Lycée)' },
  { order: 'SECONDAIRE_GENERAL', code: 'TLE', name: 'Terminale (Lycée)' },
];

export async function seedDefaultLevels(schoolId: string, client: DB | Tx = db) {
  await client.insert(schema.levels).values(
    DEFAULT_LEVELS.map((l, i) => ({ schoolId, position: i, ...l })),
  ).onConflictDoNothing();
}

/** Génère un matricule unique et séquentiel (verrou consultatif pour éviter les doublons). */
export async function nextMatricule(tx: Tx, school: { id: string; code: string }, yearLabel: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'matricule:' + school.id}))`);
  const prefix = `EB-${school.code}-${yearLabel.slice(0, 4)}-`;
  const r = await tx.execute<{ n: number }>(sql`
    select coalesce(max(substring(matricule from '[0-9]+$')::int), 0) as n
    from students where matricule like ${prefix + '%'}`);
  const n = Number(r.rows[0]?.n ?? 0) + 1;
  return prefix + String(n).padStart(5, '0');
}
