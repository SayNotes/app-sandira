import { SandiraError } from "@sandira/shared";
import { loginAttempts, lt, purgeExpiredSandboxSessions } from "@sandira/db";
import { apiError, apiOk } from "@/lib/api-response";
import { getReadyDb } from "@/lib/db-init";
import { getCronSecret } from "@/lib/env";

/** Catatan rate limit (login & peluncuran simulasi) yang lebih tua dari ini sudah tidak terpakai. */
const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  try {
    // Di produksi getCronSecret() melempar galat bila CRON_SECRET kosong, jadi endpoint tidak pernah terbuka.
    const cronSecret = getCronSecret();
    if (cronSecret) {
      const authHeader = request.headers.get("authorization");
      if (authHeader !== `Bearer ${cronSecret}`) {
        throw new SandiraError("FORBIDDEN_ROLE", "Kunci otorisasi cron tidak valid.");
      }
    }

    const db = await getReadyDb();
    const purgedCount = await purgeExpiredSandboxSessions(db);
    await db
      .delete(loginAttempts)
      .where(lt(loginAttempts.attemptedAt, new Date(Date.now() - RATE_LIMIT_RETENTION_MS)));
    return apiOk({
      purgedCount,
      executedAt: new Date().toISOString(),
    });
  } catch (err) {
    return apiError(err);
  }
}
