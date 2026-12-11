import { SandiraError } from "@sandira/shared";
import { purgeExpiredSandboxSessions } from "@sandira/db";
import { apiError, apiOk } from "@/lib/api-response";
import { getReadyDb } from "@/lib/db-init";

export async function GET(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (cronSecret && !cronSecret.includes("replace-with")) {
      const authHeader = request.headers.get("authorization");
      if (authHeader !== `Bearer ${cronSecret}`) {
        throw new SandiraError("FORBIDDEN_ROLE", "Kunci otorisasi cron tidak valid.");
      }
    }

    const db = await getReadyDb();
    const purgedCount = await purgeExpiredSandboxSessions(db);
    return apiOk({
      purgedCount,
      executedAt: new Date().toISOString(),
    });
  } catch (err) {
    return apiError(err);
  }
}
