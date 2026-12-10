import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePgJs } from "drizzle-orm/postgres-js";
import { migrate as migratePgJs } from "drizzle-orm/postgres-js/migrator";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { inArray, sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";
import { INTEGRITY_TRIGGERS_AND_RLS_SQL } from "./triggers";

export type SandiraDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

const currentDir = dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_FOLDER = resolve(currentDir, "../migrations");
const DEFAULT_LOCAL_PGLITE_DIR = resolve(currentDir, "../../../.data/pglite");

declare global {
  // Singleton agar hot-reload Next.js di mode dev tidak membuka banyak koneksi
  var __sandiraDbPromise: Promise<SandiraDatabase> | undefined;
  var __sandiraPgliteInstance: PGlite | undefined;
  var __sandiraPgClient: ReturnType<typeof postgres> | undefined;
}

export function isExternalPostgresConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("projectref"));
}

/**
 * Menerapkan migrasi skema Drizzle + SQL trigger integritas & RLS pada instance PGlite.
 */
export async function applyMigrationsToPglite(
  db: PgliteDatabase<typeof schema>,
  pglite: PGlite,
): Promise<void> {
  if (existsSync(MIGRATIONS_FOLDER)) {
    await migratePglite(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }
  await pglite.exec(INTEGRITY_TRIGGERS_AND_RLS_SQL);
}

/**
 * Menerapkan migrasi skema Drizzle + SQL trigger integritas & RLS pada PostgreSQL / Supabase.
 */
export async function applyMigrationsToPostgresUrl(connectionUrl: string): Promise<void> {
  const migrationClient = postgres(connectionUrl, { max: 1, prepare: false });
  try {
    const db = drizzlePgJs(migrationClient, { schema });
    await migratePgJs(db, { migrationsFolder: MIGRATIONS_FOLDER });
    await migrationClient.unsafe(INTEGRITY_TRIGGERS_AND_RLS_SQL);
  } finally {
    await migrationClient.end();
  }
}

/**
 * Membuat instance database PostgreSQL in-memory berbasis PGlite lengkap dengan skema & trigger
 * untuk pengujian integrasi cepat dan terisolasi.
 */
export async function createInMemoryTestDb(): Promise<{
  db: SandiraDatabase;
  pglite: PGlite;
  close: () => Promise<void>;
}> {
  const pglite = new PGlite();
  const db = drizzlePglite(pglite, { schema });
  await applyMigrationsToPglite(db, pglite);
  return {
    db: db as unknown as SandiraDatabase,
    pglite,
    close: async () => {
      await pglite.close();
    },
  };
}

async function initSingletonDb(): Promise<SandiraDatabase> {
  if (isExternalPostgresConfigured()) {
    const connectionUrl = process.env.DATABASE_URL!.trim();
    // prepare: false wajib untuk Supabase Transaction Pooler (port 6543)
    const client = postgres(connectionUrl, {
      prepare: false,
      max: 10,
      idle_timeout: 20,
    });
    globalThis.__sandiraPgClient = client;
    return drizzlePgJs(client, { schema }) as unknown as SandiraDatabase;
  }

  const dataDir = process.env.PGLITE_DATA_DIR?.trim() || DEFAULT_LOCAL_PGLITE_DIR;
  mkdirSync(dataDir, { recursive: true });
  const pglite = new PGlite(dataDir);
  globalThis.__sandiraPgliteInstance = pglite;
  const db = drizzlePglite(pglite, { schema });
  await applyMigrationsToPglite(db, pglite);
  return db as unknown as SandiraDatabase;
}

/**
 * Mengembalikan koneksi database utama aplikasi:
 * - Memakai Supabase/PostgreSQL (postgres.js) apabila DATABASE_URL disetel
 * - Fallback otomatis ke PostgreSQL lokal berbasis PGlite (.data/pglite) saat dev lokal tanpa DATABASE_URL
 */
export function getDb(): Promise<SandiraDatabase> {
  if (!globalThis.__sandiraDbPromise) {
    globalThis.__sandiraDbPromise = initSingletonDb();
  }
  return globalThis.__sandiraDbPromise;
}

export async function closeDbConnection(): Promise<void> {
  globalThis.__sandiraDbPromise = undefined;
  if (globalThis.__sandiraPgClient) {
    await globalThis.__sandiraPgClient.end();
    globalThis.__sandiraPgClient = undefined;
  }
  if (globalThis.__sandiraPgliteInstance) {
    await globalThis.__sandiraPgliteInstance.close();
    globalThis.__sandiraPgliteInstance = undefined;
  }
}

export async function purgeExpiredSandboxSessions(db: SandiraDatabase): Promise<number> {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL sandira.purging_sandbox = 'on'`);

    const expiredSessions = await tx
      .select({ id: schema.sandboxSessions.id })
      .from(schema.sandboxSessions)
      .where(sql`${schema.sandboxSessions.expiresAt} <= now()`);

    if (expiredSessions.length === 0) {
      return 0;
    }

    const sessionIds = expiredSessions.map((s) => s.id);
    const expiredCycles = await tx
      .select({ id: schema.budgetCycles.id })
      .from(schema.budgetCycles)
      .where(inArray(schema.budgetCycles.sandboxSessionId, sessionIds));

    if (expiredCycles.length > 0) {
      const cycleIds = expiredCycles.map((c) => c.id);
      // Hapus tabel anak ber-trigger selagi baris budget_cycles masih ada untuk diverifikasi sandbox_session_id IS NOT NULL
      await tx.delete(schema.auditLog).where(inArray(schema.auditLog.cycleId, cycleIds));
      await tx.delete(schema.qvBallots).where(inArray(schema.qvBallots.cycleId, cycleIds));
      await tx.delete(schema.proposalsV1).where(inArray(schema.proposalsV1.cycleId, cycleIds));
    }

    await tx
      .delete(schema.sandboxSessions)
      .where(inArray(schema.sandboxSessions.id, sessionIds));

    return sessionIds.length;
  });
}
