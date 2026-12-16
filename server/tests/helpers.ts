import request from 'supertest';
import bcrypt from 'bcryptjs';
import { sql } from 'drizzle-orm';
import { createApp } from '../src/app.js';
import { db, pool, schema } from '../src/db/index.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedDefaultLevels } from '../src/lib/structure.js';

export const app = createApp();
export const api = () => request(app);
export const PW = 'Motdepasse123';

export async function resetDb() {
  await runMigrations();
  await db.execute(sql`truncate table ${sql.raw(
    ['audit_logs', 'notifications', 'documents', 'applications', 'enrollments', 'student_accounts', 'parent_student_relationships',
      'students', 'parents', 'teachers', 'classes', 'school_years', 'levels', 'user_permissions', 'user_schools', 'sessions',
      'password_reset_tokens', 'users', 'schools', 'announcements', 'media'].join(', '))} restart identity cascade`);
  await seedPermissions();
}
export async function seedPermissions() {
  const { PERMISSIONS } = await import('../src/lib/permissions.js');
  await db.insert(schema.permissions).values(Object.entries(PERMISSIONS).map(([code, label]) => ({ code, label }))).onConflictDoNothing();
}
export const closeDb = () => pool.end();

export async function makeSchool(code: string, name = `École ${code}`) {
  const [s] = await db.insert(schema.schools).values({ code, name }).returning();
  await seedDefaultLevels(s.id);
  const [y] = await db.insert(schema.schoolYears).values({ schoolId: s.id, label: '2026-2027', startDate: '2026-09-01', endDate: '2027-07-15', current: true }).returning();
  return { school: s, year: y };
}
export async function makeUser(role: typeof schema.users.$inferInsert['role'], email: string, schoolId: string | null) {
  const [u] = await db.insert(schema.users).values({ email, passwordHash: await bcrypt.hash(PW, 4), firstName: 'Test', lastName: role, role, schoolId }).returning();
  if (role === 'PARENT') await db.insert(schema.parents).values({ userId: u.id });
  return u;
}
/** Retourne un agent supertest authentifié (cookie conservé). */
export async function login(email: string) {
  const agent = request.agent(app);
  const r = await agent.post('/api/auth/login').send({ email, password: PW });
  if (r.status !== 200) throw new Error(`login ${email} → ${r.status} ${JSON.stringify(r.body)}`);
  return agent;
}
export async function makeClass(schoolId: string, yearId: string, levelCode: string, name: string, capacity = 30) {
  const [lvl] = await db.select().from(schema.levels).where(sql`${schema.levels.schoolId} = ${schoolId} and ${schema.levels.code} = ${levelCode}`);
  const [c] = await db.insert(schema.classes).values({ schoolId, schoolYearId: yearId, levelId: lvl.id, name, capacity }).returning();
  return { cls: c, level: lvl };
}
