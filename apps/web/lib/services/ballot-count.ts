import { eq, sandboxSessions, type SandiraDatabase } from "@sandira/db";
import { getCaseStudyBySlug } from "@sandira/seed-data";

/**
 * Di simulasi, suara awal tiap usulan mewakili seratus lebih keluarga contoh, tetapi di database hanya ada satu surat suara
 * wakilnya (lihat `instantiateCaseStudy`). Fungsi ini mengembalikan jumlah keluarga contoh yang belum terhitung, untuk
 * ditambahkan ke banyaknya surat suara. Desa di luar simulasi selalu 0: yang dihitung hanya surat suara sungguhan.
 */
export async function uncountedSampleFamilies(db: SandiraDatabase, cycle: { sandboxSessionId: string | null }): Promise<number> {
  if (!cycle.sandboxSessionId) return 0;
  const [session] = await db
    .select({ caseSlug: sandboxSessions.caseSlug })
    .from(sandboxSessions)
    .where(eq(sandboxSessions.id, cycle.sandboxSessionId))
    .limit(1);
  const caseDef = session ? getCaseStudyBySlug(session.caseSlug) : undefined;
  return caseDef ? caseDef.simulatedBallotCount - 1 : 0;
}
