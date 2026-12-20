"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, Info, Lock, X } from "lucide-react";
import type { AppRole } from "@sandira/shared/enums";
import { ROLE_LABELS } from "@sandira/shared/enums";
import type { SandboxRole } from "@sandira/shared/enums";
import { errorMessage } from "@/lib/api/client";
import { rolesFor, type Capability } from "@/lib/api/access";
import { useSwitchRole } from "@/lib/api/hooks";
import { shortHash } from "@/lib/format";
import { Button, ButtonLink, cx } from "@/components/ui";

/* ---------------------------------------------------------------- toast */

type Toast = { id: number; tone: "ok" | "error" | "info"; text: string };
const ToastCtx = createContext<(tone: Toast["tone"], text: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((tone: Toast["tone"], text: string) => {
    // Selama panduan latihan terbuka, kotak petunjuk sudah mengabarkan keberhasilan; pesan galat tetap tampil.
    if (tone === "ok" && document.documentElement.dataset.guide === "on") return;
    const id = ++seq.current;
    setItems((prev) => [...prev.slice(-2), { id, tone, text }]);
    // Pesan ditahan cukup lama supaya sempat dibaca tanpa terburu-buru.
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), tone === "error" ? 12000 : 7000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-24 z-[90] lg:bottom-4 in-data-[guide=on]:top-4 in-data-[guide=on]:bottom-auto flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2 print:hidden" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cx(
              "pointer-events-auto flex animate-rise items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lift ring-1",
              t.tone === "ok" && "bg-ink text-white ring-ink",
              t.tone === "error" && "bg-white text-scarlet-700 ring-scarlet/30",
              t.tone === "info" && "bg-white text-ink ring-line",
            )}
          >
            {t.tone === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-sky-300" /> : t.tone === "error" ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <Info className="mt-0.5 size-4 shrink-0 text-sky" />}
            <span className="flex-1">{t.text}</span>
            <button type="button" aria-label="Tutup" onClick={() => setItems((p) => p.filter((x) => x.id !== t.id))} className="opacity-60 hover:opacity-100">
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}

/** Menjalankan aksi async dengan status sibuk + toast sukses/galat. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <T,>(key: string, fn: () => Promise<T>, success?: string): Promise<T | null> => {
      setBusy(key);
      try {
        const out = await fn();
        if (success) toast("ok", success);
        return out;
      } catch (err) {
        toast("error", errorMessage(err));
        return null;
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );
  return { busy, run };
}

/* ---------------------------------------------------------- hash badge */

export function HashBadge({ hash, label, full = false, className, tone = "light" }: { hash: string | null | undefined; label?: string; full?: boolean; className?: string; tone?: "light" | "dark" }) {
  const [copied, setCopied] = useState(false);
  if (!hash) return <span className="font-mono text-xs text-muted">belum ada</span>;
  return (
    <button
      type="button"
      title={`Kode segel keaslian${label ? ` (${label})` : ""}: ${hash}\nKlik untuk menyalin`}
      onClick={() => {
        void navigator.clipboard?.writeText(hash);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1400);
      }}
      className={cx(
        "group inline-flex max-w-full items-center gap-2 rounded-lg px-2 py-1 text-left font-mono text-xs transition",
        tone === "light" ? "bg-sky-50 text-sky-800 ring-1 ring-sky/20 hover:bg-sky-100" : "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15",
        className,
      )}
    >
      {label ? <span className="font-sans text-xs font-semibold opacity-70">{label}</span> : null}
      <span className={cx(full ? "break-all" : "truncate")}>{full ? hash : shortHash(hash, 10, 8)}</span>
      {copied ? <Check className="size-3.5 shrink-0" /> : <Copy className="size-3.5 shrink-0 opacity-50 group-hover:opacity-100" />}
    </button>
  );
}

/* -------------------------------------------------------- header halaman */

export function PageHeader({ kicker, title, actions, children }: { kicker?: ReactNode; title: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="gutter border-b border-line bg-white pt-7 pb-6 md:pt-10 md:pb-7">
      <div className="flex flex-col justify-between gap-5 lg:gap-6 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          {kicker ? <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold tracking-[0.14em] text-muted uppercase">{kicker}</div> : null}
          <h1 className="text-[clamp(1.75rem,3.2vw,2.75rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance">{title}</h1>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}

/**
 * Kerangka setinggi layar di bawah PageHeader, ditampilkan sampai semua data isinya siap. Kalau isi muncul bertahap,
 * bagian yang tampil duluan terdorong turun oleh yang menyusul. Komponen sendiri (bukan <div> di tempat) supaya elemen
 * yang berdenyut tidak dipakai ulang React sebagai wadah isi; itu pun dihitung browser sebagai lompatan.
 */
export function ContentLoading() {
  return (
    <div className="gutter py-6" aria-busy="true">
      <div className="h-[80svh] animate-pulse rounded-[var(--radius-card)] bg-line/40" />
    </div>
  );
}

/* ------------------------------------------------------- pemberitahuan */

export function Notice({ tone = "info", title, children, action, className }: { tone?: "info" | "warn" | "lock" | "ok" | "error"; title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  const map = {
    info: { cls: "bg-sky-50 ring-sky/20 text-sky-900", icon: Info },
    warn: { cls: "bg-warn-50 ring-warn/25 text-[#7a3a06]", icon: AlertTriangle },
    lock: { cls: "bg-white ring-line text-ink", icon: Lock },
    ok: { cls: "bg-ok-50 ring-ok/25 text-[#0b5b40]", icon: CheckCircle2 },
    error: { cls: "bg-scarlet-50 ring-scarlet/25 text-scarlet-700", icon: AlertTriangle },
  } as const;
  const Icon = map[tone].icon;
  return (
    <div className={cx("flex flex-col gap-3 rounded-2xl p-4 ring-1 sm:flex-row sm:items-center", map[tone].cls, className)}>
      <div className="flex flex-1 items-start gap-3 sm:items-center">
        <Icon className="mt-0.5 size-5 shrink-0 sm:mt-0" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">{title}</p>
          {children ? <div className="mt-0.5 opacity-85">{children}</div> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

/** Tampil bila peran aktif tidak berwenang, dengan tombol pindah peran (khusus sandbox). */
export function RoleGate({ role, capability, what, isSandbox = false, cycleId }: { role: AppRole; capability: Capability; what: string; isSandbox?: boolean; cycleId?: string }) {
  const switchRole = useSwitchRole();
  const toast = useToast();
  const allowed = rolesFor(capability);
  if (allowed.includes(role)) return null;
  const target = allowed.find((r): r is SandboxRole => r === "WARGA" || r === "AUDITOR" || r === "PERANGKAT");
  return (
    <Notice
      tone="lock"
      title={`${what} hanya bisa dilakukan oleh ${allowed.map((r) => ROLE_LABELS[r]).join(" / ")}.`}
      action={
        isSandbox && target ? (
          <Button variant="dark" size="sm" onClick={() => void switchRole(target, cycleId).catch((e: unknown) => toast("error", errorMessage(e)))}>
            Ganti ke {ROLE_LABELS[target]}
          </Button>
        ) : !isSandbox && role === "PUBLIK" ? (
          <ButtonLink href="/masuk" variant="dark">
            Masuk
          </ButtonLink>
        ) : null
      }
    >
      Anda sedang melihat sebagai {ROLE_LABELS[role]}. {isSandbox ? "Di mode simulasi, Anda bisa langsung berganti peran tanpa perlu keluar masuk akun." : capability === "vote" ? "Silakan masuk dengan kartu kode dari ketua RT/RW." : "Silakan masuk dengan akun petugas desa yang sesuai untuk melanjutkan."}
    </Notice>
  );
}

/* ------------------------------------------------------------- drawer */

export function Drawer({ open, onClose, title, children, width = "max-w-xl" }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      <button type="button" aria-label="Tutup panel" className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <aside className={cx("absolute inset-y-0 right-0 flex w-full animate-drawer flex-col bg-cloud shadow-lift", width)}>
        <div className="flex items-center justify-between gap-4 border-b border-line bg-white px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0 text-base font-bold">{title}</div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex size-11 shrink-0 items-center justify-center rounded-full ring-1 ring-line hover:bg-cloud">
            <X className="size-4" />
          </button>
        </div>
        <div data-guide-scroll className="flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: typeof Info; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-white px-6 py-12 text-center sm:py-16">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
        <Icon className="size-6" />
      </span>
      <p className="text-lg font-bold">{title}</p>
      {children ? <div className="max-w-md text-sm text-muted">{children}</div> : null}
      {action}
    </div>
  );
}
