import {
  applyMigrationsToPostgresUrl,
  closeDbConnection,
  getDb,
  isExternalPostgresConfigured,
} from "./client";

async function main(): Promise<void> {
  const directUrl = process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (directUrl && isExternalPostgresConfigured()) {
    console.log("[db:migrate] Menerapkan migrasi Drizzle + trigger integritas ke PostgreSQL eksternal...");
    await applyMigrationsToPostgresUrl(directUrl);
    console.log("[db:migrate] Migrasi PostgreSQL eksternal selesai.");
    return;
  }

  console.log("[db:migrate] DATABASE_URL belum dikonfigurasi; menginisialisasi database PGlite lokal (.data/pglite)...");
  await getDb();
  await closeDbConnection();
  console.log("[db:migrate] Migrasi database lokal selesai.");
}

main().catch((err) => {
  console.error("[db:migrate] Gagal menjalankan migrasi:", err);
  process.exit(1);
});
