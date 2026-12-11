import { notFound } from "next/navigation";
import { SandiraError } from "@sandira/shared";
import { CycleNavHeader } from "@/components/cycle/CycleNavHeader";
import { getCurrentSession } from "@/lib/auth/session";
import { getCycleSummaryById } from "@/lib/services/cycle.service";

export default async function CycleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;
  const session = await getCurrentSession();

  let summary;
  try {
    summary = await getCycleSummaryById(cycleId);
  } catch (err) {
    if (err instanceof SandiraError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const canUploadV2 =
    session.role === "PERANGKAT" || session.role === "ADMIN";

  return (
    <div>
      <CycleNavHeader
        cycleId={summary.id}
        regionName={summary.region?.name ?? "Wilayah"}
        district={summary.region?.district ?? null}
        regency={summary.region?.regency ?? null}
        year={summary.year}
        status={summary.status}
        v1Hash={summary.v1Hash}
        v2Hash={summary.v2Hash}
        isSandbox={Boolean(summary.sandboxSessionId)}
        canUploadV2={canUploadV2}
      />
      <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
    </div>
  );
}
