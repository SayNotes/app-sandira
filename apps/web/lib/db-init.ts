import {
  count,
  getDb,
  isExternalPostgresConfigured,
  users,
  type SandiraDatabase,
} from "@sandira/db";
import { seedDatabase } from "@sandira/seed-data";
import { getVoterTokenPepper, isDemoSeedEnabled, isProductionRuntime } from "./env";

declare global {
  var __sandiraAutoSeeded: Promise<void> | undefined;
}

/**
 * Di produksi (mis. Vercel) PGlite menulis ke filesystem yang sementara/read-only sehingga data
 * demo bisa hilang atau error di tengah penjurian. Tolak sejak awal dengan pesan yang jelas.
 */
function assertPersistentDatabaseInProduction(): void {
  if (isProductionRuntime() && process.env.VERCEL && !isExternalPostgresConfigured()) {
    throw new Error(
      "[Sandira] DATABASE_URL wajib diisi (PostgreSQL/Supabase) saat berjalan di Vercel. PGlite lokal tidak menyimpan data secara permanen di serverless.",
    );
  }
}

/**
 * Memastikan database siap dipakai. Akun demo + 3 contoh desa diisi otomatis saat tabel users
 * masih kosong, tetapi HANYA bila isDemoSeedEnabled() (dev lokal, atau SEED_DEMO="true" untuk
 * server demo juri). Di produksi tanpa SEED_DEMO, akun demo berkata sandi publik tidak dibuat.
 */
export async function getReadyDb(): Promise<SandiraDatabase> {
  assertPersistentDatabaseInProduction();
  const db = await getDb();

  if (!globalThis.__sandiraAutoSeeded && isDemoSeedEnabled()) {
    globalThis.__sandiraAutoSeeded = (async () => {
      const [row] = await db.select({ total: count() }).from(users);
      if (!row || Number(row.total) === 0) {
        await seedDatabase(db, getVoterTokenPepper());
      }
    })();
  }

  if (globalThis.__sandiraAutoSeeded) {
    await globalThis.__sandiraAutoSeeded;
  }
  return db;
}
