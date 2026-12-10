import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { closeDbConnection, getDb } from "@sandira/db";
import { exportTemplateAndSampleFiles, seedDatabase } from "./seeder";

const currentDir = dirname(fileURLToPath(import.meta.url));
const samplesDir = resolve(currentDir, "../samples");

async function main(): Promise<void> {
  console.log("[db:seed] Memulai pengisian 3 studi kasus Sandira dan akun demo...");
  const db = await getDb();
  try {
    const result = await seedDatabase(db);
    await exportTemplateAndSampleFiles(samplesDir);
    console.log(`[db:seed] Akun staf demo siap: ${result.staffCount} akun.`);
    for (const c of result.seededCases) {
      console.log(
        `[db:seed] - ${c.slug} -> cycleId=${c.cycleId}, Skor Kepatuhan=${c.alignmentScore ?? "-"}%`,
      );
    }
    console.log(`[db:seed] Berkas sampel CSV/XLSX dibuat di: ${samplesDir}`);
  } finally {
    await closeDbConnection();
  }
}

main().catch((err) => {
  console.error("[db:seed] Gagal menjalankan seed:", err);
  process.exit(1);
});
