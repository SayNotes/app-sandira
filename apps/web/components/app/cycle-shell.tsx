"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ClipboardList,
  FileCheck2,
  FileUp,
  GitCompareArrows,
  History,
  LayoutDashboard,
  Lock,
  UserRound,
  Vote,
} from "lucide-react";
import type { AppRole } from "@sandira/shared/enums";
import { CYCLE_STATUSES, ROLE_LABELS } from "@sandira/shared/enums";
import { demo, useCycle, useDemo } from "@/lib/demo/store";
import type { DemoCycle } from "@/lib/demo/types";
import { IndonesiaFlag, MenuButton } from "@/components/site-menu";
import { ButtonLink, CycleBadge, cx } from "@/components/ui";
import { ToastProvider } from "./kit";

const CycleCtx = createContext<{ cycle: DemoCycle; role: AppRole; name: string } | null>(null);

export function useCycleCtx() {
  const ctx = useContext(CycleCtx);
  if (!ctx) throw new Error("useCycleCtx harus di dalam CycleShell");
  return ctx;
}

const TABS = [
  { seg: "", label: "Ringkasan", icon: LayoutDashboard },
  { seg: "/usulan", label: "Usulan", icon: ClipboardList },
  { seg: "/voting", label: "Voting QV", icon: Vote },
  { seg: "/v1", label: "Commit V1", icon: Lock },
  { seg: "/v2/unggah", label: "Unggah V2", icon: FileUp },
  { seg: "/diff", label: "Perbandingan", icon: GitCompareArrows },
  { seg: "/audit", label: "Jejak Audit", icon: History },
  { seg: "/laporan", label: "Berita Acara", icon: FileCheck2 },
];

export const ROLE_HINTS: Record<AppRole, string> = {
  PUBLIK: "Melihat peringkat, perbandingan, jejak audit, dan memverifikasi laporan.",
  WARGA: "Memberi suara QV (100 kredit), melihat hasil, dan meminta klarifikasi.",
  AUDITOR: "Mengonfirmasi atau menolak pasangan berlabel “Perlu Konfirmasi”.",
  PERANGKAT: "Mengelola usulan saat DRAFT, mengunggah APBDes final, dan mengisi alasan resmi.",
  ADMIN: "Membuka voting, mengunci Commit V1, dan menerbitkan Berita Acara.",
};

const ROLE_ORDER: AppRole[] = ["WARGA", "PERANGKAT", "AUDITOR", "ADMIN", "PUBLIK"];

export function RoleSwitcher({ role }: { role: AppRole }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Peran: ${ROLE_LABELS[role]}. Ganti peran`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2.5 rounded-full border border-line-strong bg-white pr-3 pl-1.5 text-sm font-semibold transition hover:border-ink/40"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-sky text-white">
          <UserRound className="size-4" />
        </span>
        <span className="hidden sm:inline">{ROLE_LABELS[role]}</span>
        <ChevronDown className="size-4 text-muted" />
      </button>
      {open ? (
        <div role="menu" aria-label="Ganti peran" className="absolute right-0 z-50 mt-2 w-[min(340px,calc(100vw-2rem))] animate-rise rounded-2xl border border-line bg-white p-2 shadow-lift">
          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Ganti peran (sandbox)</p>
          {ROLE_ORDER.map((r) => (
            <button
              key={r}
              role="menuitemradio"
              aria-checked={r === role}
              type="button"
              onClick={() => {
                demo.setRole(r);
                setOpen(false);
              }}
              className={cx("flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition", r === role ? "bg-sky-50" : "hover:bg-cloud")}
            >
              <span className={cx("mt-1 size-2.5 shrink-0 rounded-full ring-2", r === role ? "bg-sky ring-sky/30" : "bg-white ring-line-strong")} />
              <span>
                <span className="block text-sm font-semibold">{ROLE_LABELS[r]}</span>
                <span className="block text-xs leading-snug text-muted">{ROLE_HINTS[r]}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function StatusRail({ cycle }: { cycle: DemoCycle }) {
  const current = CYCLE_STATUSES.indexOf(cycle.status);
  return (
    <ol className="hidden items-center gap-1.5 xl:flex" aria-label="Status siklus">
      {CYCLE_STATUSES.map((s, i) => (
        <li key={s} className="flex items-center gap-1.5">
          <span
            className={cx(
              "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider",
              i < current && "bg-sky-50 text-sky-700",
              i === current && "bg-ink text-white",
              i > current && "text-muted/60",
            )}
          >
            {s}
          </span>
          {i < CYCLE_STATUSES.length - 1 ? <span className={cx("h-px w-3", i < current ? "bg-sky" : "bg-line-strong")} /> : null}
        </li>
      ))}
    </ol>
  );
}

export function CycleShell({ id, children }: { id: string; children: ReactNode }) {
  const { cycle, hydrated, role } = useCycle(id);
  const { session } = useDemo();
  const pathname = usePathname();
  const base = `/c/${id}`;

  return (
    <ToastProvider>
      <div className="flex min-h-svh flex-col">
        <div className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-xl print:hidden">
          <div className="gutter flex h-16 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <Link href="/" className="flex shrink-0 items-center gap-2.5 font-bold tracking-tight">
                <IndonesiaFlag /> <span className="hidden sm:inline">Sandira</span>
              </Link>
              <span className="h-6 w-px bg-line" />
              {cycle ? (
                <div className="flex min-w-0 items-center gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm leading-tight font-bold">
                      {cycle.region.name} <span className="font-medium text-muted">· {cycle.year}</span>
                    </p>
                    <p className="truncate text-xs text-muted">
                      {cycle.region.district}, {cycle.region.regency}
                    </p>
                  </div>
                  <span className="hidden md:block">
                    <CycleBadge status={cycle.status} />
                  </span>
                </div>
              ) : (
                <span className="h-4 w-40 animate-pulse rounded bg-line" />
              )}
            </div>
            <div className="flex items-center gap-3">
              {cycle ? <StatusRail cycle={cycle} /> : null}
              <RoleSwitcher role={role} />
              <MenuButton tone="dark" />
            </div>
          </div>
          <nav className="gutter flex gap-1 overflow-x-auto" aria-label="Menu siklus">
            {TABS.map(({ seg, label, icon: Icon }) => {
              const href = `${base}${seg}`;
              const active = seg === "" ? pathname === base : pathname.startsWith(href);
              return (
                <Link
                  key={seg}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "relative flex shrink-0 items-center gap-2 px-3 py-3 text-[13px] font-semibold transition",
                    active ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  <Icon className={cx("size-4", active ? "text-sky" : "")} />
                  {label}
                  {active ? <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-sky" /> : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="gutter flex items-center gap-3 border-b border-sky/15 bg-sky-50 py-2.5 text-[13px] text-sky-900 print:hidden">
          <span className="rounded-full bg-sky px-2 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase">Sandbox</span>
          <p className="min-w-0 flex-1 truncate">
            <b>{session.name}</b> sebagai {ROLE_LABELS[role]}: {ROLE_HINTS[role]}
          </p>
          <Link href="/sandbox" className="hidden shrink-0 font-semibold text-sky-700 hover:underline sm:block">
            Atur ulang sandbox
          </Link>
        </div>

        <div className="flex-1">
          {!hydrated || !cycle ? (
            <ShellLoading id={id} hydrated={hydrated} />
          ) : (
            <CycleCtx.Provider value={{ cycle, role, name: session.name }}>{children}</CycleCtx.Provider>
          )}
        </div>
      </div>
    </ToastProvider>
  );
}

function ShellLoading({ id, hydrated }: { id: string; hydrated: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 1500);
    return () => window.clearTimeout(t);
  }, []);
  if (hydrated && slow && !["sukamaju-2026", "tembalang-2026", "wanasari-2026"].includes(id)) {
    return (
      <div className="gutter py-24 text-center">
        <p className="text-2xl font-bold">Siklus tidak ditemukan</p>
        <p className="mt-2 text-muted">Siklus ini tidak ada di sandbox browser Anda. Mulai lagi dari halaman sandbox.</p>
        <ButtonLink href="/sandbox" className="mt-6">
          Buka sandbox
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="gutter grid gap-4 py-10">
      <div className="h-10 w-1/3 animate-pulse rounded-xl bg-line/70" />
      <div className="h-5 w-1/2 animate-pulse rounded-lg bg-line/60" />
      <div className="mt-4 grid gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-line/50" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-line/40" />
    </div>
  );
}
