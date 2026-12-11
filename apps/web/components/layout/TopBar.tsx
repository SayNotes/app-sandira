"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ROLE_LABELS,
  type SandboxRole,
  type SessionIdentity,
} from "@sandira/shared";
import { FlaskConical, LogIn, LogOut, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";

const SANDBOX_ROLES: ReadonlyArray<{
  role: SandboxRole;
  shortLabel: string;
  guidance: string;
}> = [
  {
    role: "WARGA",
    shortLabel: "Warga",
    guidance:
      "Anda sebagai Warga (1 KK): bagi 100 kredit suara di Ruang QV atau kirim permintaan klarifikasi pada baris diff.",
  },
  {
    role: "AUDITOR",
    shortLabel: "Publik-Auditor",
    guidance:
      "Anda sebagai Publik-Auditor (BPD): konfirmasi atau tolak pasangan berlabel Perlu Konfirmasi pada layar Policy Diff.",
  },
  {
    role: "PERANGKAT",
    shortLabel: "Perangkat Desa",
    guidance:
      "Anda sebagai Perangkat Desa: unggah draf APBDes V2, isi alasan resmi pada baris Dicoret/Berubah Pagu/Sisipan, dan jawab klarifikasi.",
  },
];

export function TopBar({
  initialSession,
  sandboxEnabled,
}: {
  initialSession: SessionIdentity;
  sandboxEnabled: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { pushToast } = useToast();
  const [session, setSession] = React.useState<SessionIdentity>(initialSession);
  const [switching, setSwitching] = React.useState<SandboxRole | null>(null);

  React.useEffect(() => {
    setSession(initialSession);
  }, [initialSession]);

  const isSandboxSession = Boolean(sandboxEnabled && session.sandboxSessionId);
  const cycleMatch = /^\/c\/([0-9a-f-]{36})/i.exec(pathname);
  const activeCycleId = cycleMatch?.[1] ?? session.cycleId;

  const handleSwitchSandboxRole = async (nextRole: SandboxRole) => {
    if (nextRole === session.role || switching) return;
    setSwitching(nextRole);
    try {
      const res = await fetch("/api/sandbox/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole, cycleId: activeCycleId }),
      });
      const json = (await res.json()) as {
        data?: { session: SessionIdentity };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        pushToast({
          tone: "error",
          title: "Gagal mengganti peran",
          description: json.error?.message ?? "Coba muat ulang halaman.",
        });
        return;
      }
      setSession(json.data.session);
      pushToast({
        tone: "info",
        title: `Beralih ke peran ${ROLE_LABELS[nextRole]}`,
        description: SANDBOX_ROLES.find((r) => r.role === nextRole)?.guidance,
      });
      router.refresh();
    } finally {
      setSwitching(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setSession({ role: "PUBLIK" });
    pushToast({
      tone: "info",
      title: "Sesi ditutup",
      description: "Anda sekarang melihat Sandira sebagai Publik.",
    });
    router.push("/");
    router.refresh();
  };

  const currentSandboxGuide = SANDBOX_ROLES.find(
    (r) => r.role === session.role,
  )?.guidance;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[var(--text)] no-underline"
          >
            <span className="font-mono-num inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-blue-200 bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand)]">
              S~
            </span>
            <div>
              <span className="text-base font-bold tracking-tight">Sandira</span>
              <span className="ml-2 hidden text-xs text-[var(--text-muted)] sm:inline">
                Sanding &amp; Suara
              </span>
            </div>
          </Link>

          {isSandboxSession ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--modified-border)] bg-[var(--modified-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--modified)]">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Mode Sandbox — data fiktif</span>
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSandboxSession ? (
            <div
              role="group"
              aria-label="Pengalih peran cepat Mode Sandbox"
              className="inline-flex rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5"
            >
              {SANDBOX_ROLES.map((item) => {
                const active = session.role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    disabled={switching !== null}
                    onClick={() => handleSwitchSandboxRole(item.role)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-[6px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[var(--surface)] text-[var(--brand)] shadow-xs"
                        : "text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : null}

          {session.role === "ADMIN" ? (
            <Link
              href="/admin"
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
              <span>Panel Admin</span>
            </Link>
          ) : null}

          {session.role === "PUBLIK" ? (
            <Link
              href="/masuk"
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
            >
              <LogIn className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
              <span>Masuk</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              {!isSandboxSession ? (
                <span className="hidden rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] md:inline-block">
                  {ROLE_LABELS[session.role]}
                </span>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                aria-label="Keluar dari sesi"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSandboxSession ? "Akhiri Sandbox" : "Keluar"}</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {isSandboxSession && currentSandboxGuide ? (
        <div className="border-t border-[var(--border)] bg-[var(--brand-soft)] px-4 py-1.5 text-xs text-slate-800 sm:px-6">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2">
            <span>{currentSandboxGuide}</span>
            {activeCycleId ? (
              <Link
                href={`/c/${activeCycleId}`}
                className="font-semibold text-[var(--brand)] underline underline-offset-2"
              >
                Ringkasan Siklus Sandbox
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
