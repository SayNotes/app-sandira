import { count, getDb, users, type SandiraDatabase } from "@sandira/db";
import { seedDatabase } from "@sandira/seed-data";
import { getVoterTokenPepper } from "./env";

declare global {
  var __sandiraAutoSeeded: Promise<void> | undefined;
}

/**
 * Memastikan database siap dipakai dan (pada lingkungan dev lokal) otomatis ter-seed
 * apabila tabel users masih kosong.
 */
export async function getReadyDb(): Promise<SandiraDatabase> {
  const db = await getDb();

  if (!globalThis.__sandiraAutoSeeded) {
    globalThis.__sandiraAutoSeeded = (async () => {
      const [row] = await db.select({ total: count() }).from(users);
      if (!row || Number(row.total) === 0) {
        await seedDatabase(db, getVoterTokenPepper());
      }
    })();
  }

  await globalThis.__sandiraAutoSeeded;
  return db;
}
