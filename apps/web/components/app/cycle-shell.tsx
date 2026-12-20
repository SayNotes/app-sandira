"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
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
  LogOut,
  UserRound,
  Vote,
} from "lucide-react";
import { CASE_REGIONS } from "@sandira/seed-data/regions";
import type { AppRole, CycleStatus, SandboxRole } from "@sandira/shared/enums";
import { CYCLE_STATUSES, CYCLE_STATUS_LABELS, ROLE_LABELS } from "@sandira/shared/enums";
import { errorMessage } from "@/lib/api/client";
import { logout, SANDBOX_ROLES, useCycleSummary, useRefreshCycle, useRegions, useSession, useSwitchRole } from "@/lib/api/hooks";
import type { CycleSummary } from "@/lib/api/types";
import { can as canFor, type Capability } from "@/lib/api/access";
import { isDemoRegion, OWN_VILLAGE_SLUG } from "@/lib/demo";
import { MenuButton } from "@/components/site-menu";
import { LogoMark } from "@/components/brand";
import { DemoStrip } from "@/components/demo-label";
import { CompactFooter } from "@/components/site-footer";
import { ButtonLink, CycleBadge, cx } from "@/components/ui";
import { GuideOpenButton, GuideProvider } from "./guide";
import { ToastProvider, useToast } from "./kit";

export interface CycleCtxValue {
  id: string;
  cycle: CycleSummary;
  role: AppRole;
  name: string;
  isSandbox: boolean;
  /** Apakah sesi aktif boleh melakukan aksi ini (cermin requireRole di server). */
  can: (capability: Capability) => boolean;
  /** Muat ulang semua data siklus setelah mutasi. */
  refresh: () => Promise<void>;
}

const CycleCtx = createContext<CycleCtxValue | null>(null);

export function useCycleCtx() {
  const ctx = useContext(CycleCtx);
  if (!ctx) throw new Error("useCycleCtx harus di dalam CycleShell");
  return ctx;
}

/** `from`: tahap paling awal menu ini berguna bagi warga. `staffOnly`: khusus pekerjaan petugas. */
const TABS: Array<{ seg: string; label: string; icon: typeof Vote; from?: CycleStatus; staffOnly?: boolean }> = [
  { seg: "", label: "Ringkasan", icon: LayoutDashboard },
  { seg: "/voting", label: "Pilih Usulan", icon: Vote, from: "VOTING" },
  { seg: "/usulan", label: "Daftar Usulan", icon: ClipboardList },
  { seg: "/v1", label: "Hasil Suara", icon: Lock, from: "LOCKED" },
  { seg: "/v2/unggah", label: "Unggah Anggaran", icon: FileUp, staffOnly: true },
  { seg: "/diff", label: "Bandingkan", icon: GitCompareArrows, from: "DIFFED" },
  { seg: "/laporan", label: "Laporan Resmi", icon: FileCheck2, from: "DIFFED" },
  { seg: "/audit", label: "Riwayat", icon: History },
];

/** Warga & pengunjung hanya melihat menu yang sudah ada isinya; petugas tetap melihat semuanya. */
function visibleTabs(role: AppRole, status: CycleStatus | undefined) {
  if (role !== "WARGA" && role !== "PUBLIK") return TABS;
  const now = status ? CYCLE_STATUSES.indexOf(status) : 0;
  return TABS.filter((t) => {
    if (t.staffOnly) return false;
    if (t.seg === "/voting") return status === "VOTING";
    return !t.from || CYCLE_STATUSES.indexOf(t.from) <= now;
  });
}

export const ROLE_HINTS: Record<AppRole, string> = {
  PUBLIK: "Melihat urutan usulan, perbandingan anggaran, riwayat perubahan, dan mengecek keaslian laporan.",
  WARGA: "Membagikan 100 poin suara keluarga ke usulan warga, melihat hasil, dan mengirim pertanyaan.",
  AUDITOR: "Memeriksa dan memutuskan kegiatan yang namanya mirip antara usulan warga dan anggaran desa.",
  PERANGKAT: "Mencatat daftar usulan musyawarah, mengunggah dokumen anggaran desa, dan menulis penjelasan perubahan.",
  ADMIN: "Membuka pemungutan suara, mengunci hasil suara warga, dan menerbitkan Berita Acara.",
};


export function RoleSwitcher({ role, cycleId, isSandbox }: { role: AppRole; cycleId?: string; isSandbox: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const switchRole = useSwitchRole();
  const toast = useToast();
  const router = useRouter();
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

  async function pick(r: SandboxRole) {
    setBusy(true);
    try {
      await switchRole(r, cycleId);
      setOpen(false);
    } catch (err) {
      toast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await logout();
      setOpen(false);
      router.push("/masuk");
      router.refresh();
    } catch (err) {
      toast("error", errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    // Di HP menu mengikuti lebar header (bukan tombol) supaya tidak keluar dari tepi layar.
    <div ref={ref} className="sm:relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Peran: ${ROLE_LABELS[role]}. ${isSandbox ? "Ganti peran" : "Menu akun"}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 items-center gap-2.5 rounded-full border border-line-strong bg-white px-1.5 text-sm sm:pr-3 font-semibold transition hover:border-ink/40"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-sky text-white">
          <UserRound className="size-4" />
        </span>
        <span className="hidden sm:inline">{ROLE_LABELS[role]}</span>
        <ChevronDown className="hidden size-4 text-muted sm:block" />
      </button>
      {open ? (
        <div role="menu" aria-label={isSandbox ? "Ganti peran" : "Menu akun"} className="absolute inset-x-4 top-14 z-50 mt-2 sm:top-full max-h-[calc(100svh-6rem)] animate-rise overflow-y-auto rounded-2xl sm:right-0 sm:left-auto sm:w-[22rem] border border-line bg-white p-2 shadow-lift">
          {isSandbox ? (
            <>
              <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-[0.14em] text-muted uppercase">Ganti peran simulasi</p>
              {SANDBOX_ROLES.map((r) => (
                <button
                  key={r}
                  role="menuitemradio"
                  aria-checked={r === role}
                  type="button"
                  disabled={busy}
                  onClick={() => void pick(r)}
                  className={cx("flex w-full items-start gap-3.5 rounded-xl px-3 py-3 text-left transition disabled:opacity-60", r === role ? "bg-sky-50" : "hover:bg-cloud")}
                >
                  <span className={cx("mt-0.5 size-5 shrink-0 rounded-full border-2 bg-white", r === role ? "border-[6px] border-sky" : "border-line-strong")} />
                  <span>
                    <span className="block text-base leading-snug font-semibold">{ROLE_LABELS[r]}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted">{ROLE_HINTS[r]}</span>
                  </span>
                </button>
              ))}
              <p className="mx-3 mt-2 border-t border-line pt-3 pb-2 text-xs leading-relaxed text-muted">Di mode simulasi, mengunci hasil suara dan menerbitkan Berita Acara tetap bisa dicoba dari peran mana saja.</p>
            </>
          ) : role === "PUBLIK" ? (
            <Link href="/masuk" role="menuitem" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-cloud">
              <UserRound className="size-4 text-sky" /> Masuk sebagai warga atau petugas desa
            </Link>
          ) : (
            <button type="button" role="menuitem" disabled={busy} onClick={() => void signOut()} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-cloud disabled:opacity-60">
              <LogOut className="size-4 text-scarlet" /> Keluar
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function StatusRail({ cycle }: { cycle: CycleSummary }) {
  const current = CYCLE_STATUSES.indexOf(cycle.status);
  return (
    <ol className="hidden items-center gap-1.5 2xl:flex" aria-label="Tahap musyawarah">
      {CYCLE_STATUSES.map((s, i) => (
        <li key={s} className="flex items-center gap-1.5">
          <span
            className={cx(
              "rounded-md px-2 py-0.5 text-xs font-semibold",
              i < current && "bg-sky-50 text-sky-700",
              i === current && "bg-ink text-white",
              i > current && "text-muted/60",
            )}
          >
            {CYCLE_STATUS_LABELS[s]}
          </span>
          {i < CYCLE_STATUSES.length - 1 ? <span className={cx("h-px w-2.5", i < current ? "bg-sky" : "bg-line-strong")} /> : null}
        </li>
      ))}
    </ol>
  );
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function CycleShell({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ToastProvider>
      {UUID_RE.test(id) ? <ShellInner id={id}>{children}</ShellInner> : id === OWN_VILLAGE_SLUG ? <OwnVillageResolver /> : <SlugResolver slug={id} />}
    </ToastProvider>
  );
}

/** Bagian alamat setelah desanya: `/c/sukamaju-2026/v2/unggah` → `/v2/unggah`. */
function useVillagePage(): string {
  return usePathname().replace(/^\/c\/[^/]+/, "");
}

/** Alamat umum `/c/desa-saya/…` → desa tempat sesi ini terdaftar; tanpa sesi seperti itu, contoh utama. */
function OwnVillageResolver() {
  const { session, loading } = useSession();
  const ownQ = useCycleSummary(session.cycleId ?? "", Boolean(session.cycleId));
  const router = useRouter();
  const page = useVillagePage();
  const own = ownQ.data;
  useEffect(() => {
    if (!own) return;
    // Belum ada yang bisa dibandingkan: Ringkasan menjelaskan tahap sekarang dan langkah berikutnya.
    const early = page === "/diff" && own.status !== "DIFFED" && own.status !== "PUBLISHED";
    router.replace(`/c/${own.id}${early ? "" : page}`);
  }, [own, page, router]);
  if (loading || own || (session.cycleId && ownQ.isPending)) return <ShellLoading />;
  return <SlugResolver slug="sukamaju-2026" />;
}

/** Slug studi kasus yang ramah dibagikan (mis. /c/sukamaju-2026/diff) → siklus publik hasil seed. */
function SlugResolver({ slug }: { slug: string }) {
  const regions = useRegions();
  const router = useRouter();
  const page = useVillagePage();
  const region = Object.entries(CASE_REGIONS).find(([key]) => key === slug)?.[1];
  const year = Number(slug.slice(-4));
  const match = region ? regions.data?.cycles.find((c) => c.regionName === region.name && c.year === year) : undefined;
  useEffect(() => {
    if (match) router.replace(`/c/${match.id}${page}`);
  }, [match, page, router]);
  if (regions.isPending || match) return <ShellLoading />;
  return (
    <div className="gutter py-24 text-center">
      <p className="text-2xl font-bold">Data anggaran desa tidak ditemukan</p>
      <p className="mt-2 text-muted">Halaman yang Anda buka tidak ditemukan. Silakan mulai dari halaman simulasi atau pilih contoh desa di beranda.</p>
      <ButtonLink href="/sandbox" className="mt-6">
        Buka simulasi
      </ButtonLink>
    </div>
  );
}

function ShellInner({ id, children }: { id: string; children: ReactNode }) {
  const cycleQ = useCycleSummary(id);
  const { session, role: sessionRole, isSandbox, loading } = useSession();
  const refresh = useRefreshCycle(id);
  const pathname = usePathname();
  const base = `/c/${id}`;
  const cycle = cycleQ.data ?? null;
  // Di HP tab tidak muat semua: geser deretannya supaya tab yang sedang dibuka selalu terlihat.
  const navRef = useRef<HTMLElement>(null);
  const ready = !!cycle && !loading;
  const waiting = !ready && !cycleQ.isError;
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>("[aria-current='page']");
    if (nav && tab) nav.scrollTo({ left: tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2 });
  }, [pathname, sessionRole, ready]);
  const name = session.userName ?? ROLE_LABELS[sessionRole];
  const ownSandbox = isSandbox && session.cycleId === id;
  // Sesi sandbox & token warga terikat ke satu siklus; di siklus lain mereka hanya publik.
  const boundElsewhere = (isSandbox || sessionRole === "WARGA") && session.cycleId !== id;
  const role: AppRole = boundElsewhere ? "PUBLIK" : sessionRole;

  const page = (
    <div className="app-shell flex min-h-svh flex-col">
      <div data-guide-header className="sticky top-0 z-40 border-b border-line bg-white/95 print:hidden">
        <div className="gutter flex h-16 items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <Link href="/" aria-label="Sandira, beranda" className="flex shrink-0 items-center gap-2.5 font-bold tracking-tight">
              <LogoMark /> <span className="hidden sm:inline">Sandira</span>
            </Link>
            <span className="hidden h-6 w-px bg-line sm:block" />
            {cycle ? (
              <div className="flex min-w-0 items-center gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm leading-tight font-bold">
                    {cycle.region.name} <span className="hidden font-medium text-muted sm:inline">· {cycle.year}</span>
                  </p>
                  <p className="truncate text-xs text-muted">
                    <span className="sm:hidden">{cycle.year} · </span>
                    {[cycle.region.district, cycle.region.regency].filter(Boolean).join(", ")}
                  </p>
                </div>
                <span className="hidden lg:block">
                  <CycleBadge status={cycle.status} />
                </span>
              </div>
            ) : (
              <span className="h-4 w-40 animate-pulse rounded bg-line" />
            )}
          </div>
          <div className="flex shrink-0 items-center sm:gap-3">
            {cycle ? <StatusRail cycle={cycle} /> : null}
            {!loading ? <RoleSwitcher role={sessionRole} cycleId={id} isSandbox={ownSandbox} /> : null}
            <MenuButton tone="dark" />
          </div>
        </div>
        <nav ref={navRef} className="gutter no-scrollbar flex overflow-x-auto max-lg:[mask-image:linear-gradient(to_right,#000_calc(100%-1.75rem),transparent)] sm:gap-1" aria-label="Menu halaman desa">
          {visibleTabs(role, cycle?.status).map(({ seg, label, icon: Icon }) => {
            const href = `${base}${seg}`;
            const active = seg === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link
                key={seg}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex min-h-12 shrink-0 items-center gap-2 px-3 py-3 text-base font-semibold transition first:-ml-3",
                  active ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                <Icon className={cx("size-4", active ? "text-sky" : "")} />
                {label}
                {active ? <span className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-sky" /> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {ready && isDemoRegion(cycle.region.name, cycle.region.district) ? <DemoStrip /> : null}

      {boundElsewhere && !waiting ? (
        <div className="gutter flex flex-col gap-1 border-b border-line bg-cloud py-2.5 sm:flex-row sm:items-center sm:gap-3 text-sm text-muted print:hidden">
          <p className="min-w-0 flex-1">
            {isSandbox ? "Halaman ini bukan bagian dari simulasi Anda." : "Kartu kode Anda terdaftar di desa lain."} Di sini Anda hanya bisa melihat-lihat.
          </p>
          {session.cycleId ? (
            <Link href={`/c/${session.cycleId}`} className="shrink-0 font-semibold text-sky-700 hover:underline">
              {isSandbox ? "Kembali ke simulasi saya" : "Kembali ke halaman desa saya"}
            </Link>
          ) : null}
        </div>
      ) : null}

      {ownSandbox && !waiting ? (
        <div className="gutter flex items-center gap-3 border-b border-sky/15 bg-sky-50 py-2.5 text-sm text-sky-900 print:hidden">
          <span className="rounded-full bg-sky px-2 py-0.5 text-xs font-bold tracking-wider text-white uppercase">Latihan</span>
          <p className="min-w-0 flex-1">
            <b>{name}</b>
            <span className="hidden sm:inline">: {ROLE_HINTS[role]}</span>
          </p>
          <GuideOpenButton className="-my-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-sky-700 hover:underline" />
          <Link href="/sandbox" className="hidden shrink-0 font-semibold text-sky-700 hover:underline sm:block">
            Ulangi simulasi
          </Link>
        </div>
      ) : null}

      {/* `key`: ketiga pita di atas dan isi halaman menggantikan kerangka sekaligus, jadi pita tidak mendorong isinya turun.
          Minimal setinggi layar dikurangi header, supaya footer tidak ikut bergeser saat isi halaman selesai dimuat. */}
      <main key={waiting ? "memuat" : "isi"} className="min-h-[calc(100svh-7rem)] flex-1 print:min-h-0">
        {cycleQ.isError ? (
          <div className="gutter py-24 text-center">
            <p className="text-2xl font-bold">Data anggaran desa tidak ditemukan</p>
            <p className="mt-2 text-muted">{errorMessage(cycleQ.error)} Silakan mulai lagi dari halaman simulasi atau pilih desa di beranda.</p>
            <ButtonLink href="/sandbox" className="mt-6">
              Buka simulasi
            </ButtonLink>
          </div>
        ) : !ready ? (
          <ShellLoading />
        ) : (
          <CycleCtx.Provider
            value={{
              id,
              cycle,
              role,
              name,
              isSandbox: ownSandbox,
              can: (c) => canFor(role, c, ownSandbox),
              refresh,
            }}
          >
            {children}
          </CycleCtx.Provider>
        )}
      </main>
      <CompactFooter />
    </div>
  );
  return <GuideProvider enabled={ownSandbox}>{page}</GuideProvider>;
}

function ShellLoading() {
  return (
    <div className="gutter grid gap-4 py-10" aria-busy="true">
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
