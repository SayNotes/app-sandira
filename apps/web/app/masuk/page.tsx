import { LoginTabsClient } from "@/components/auth/LoginTabsClient";
import { SandboxLauncherButton } from "@/components/home/SandboxLauncherButton";
import { listPublicRegionsWithCycles } from "@/lib/services/cycle.service";

export const dynamic = "force-dynamic";

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ cycleId?: string; next?: string }>;
}) {
  const params = await searchParams;
  const { cycles } = await listPublicRegionsWithCycles();

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="mb-6 space-y-1.5">
        <h1 className="text-2xl font-bold text-[var(--text)]">Masuk ke Sandira</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Gunakan token sekali pakai dari panitia RT/RW untuk memberi suara, atau akun resmi untuk perangkat desa dan auditor BPD.
        </p>
      </div>

      <LoginTabsClient
        cycles={cycles.map((c) => ({
          id: c.id,
          regionName: c.regionName,
          year: c.year,
          status: c.status,
        }))}
        defaultCycleId={params.cycleId}
        nextPath={params.next}
      />

      <div className="mt-6 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-4 text-xs">
        <p className="font-semibold text-[var(--text)]">
          Ingin menguji seluruh peran tanpa login?
        </p>
        <p className="mt-1 text-[var(--text-muted)]">
          Buka Mode Sandbox 1-klik untuk berpindah antara Warga, Auditor BPD, dan Perangkat Desa secara instan.
        </p>
        <div className="mt-3">
          <SandboxLauncherButton
            slug="sukamaju-2026"
            variant="secondary"
            size="sm"
            label="Buka Sandbox Sukamaju 2026"
          />
        </div>
      </div>
    </div>
  );
}
