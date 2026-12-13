"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowRight, CircleAlert, CircleCheck, Download, Lock, Play, Plus, Printer, ShieldCheck, UserCog } from "lucide-react";
import { CYCLE_STATUSES, type RegionType } from "@sandira/shared/enums";
import type { BudgetCycleDto, RegionDto } from "@sandira/shared";
import { apiSend } from "@/lib/api/client";
import { useAdminStats, useRefreshCycle, useRegions, useSession } from "@/lib/api/hooks";
import type { AdminCycleStats, PublicCycleItem } from "@/lib/api/types";
import { adminTasks } from "@/lib/admin-tasks";
import { CASE_PHOTOS, PHOTOS } from "@/lib/media";
import { formatDateTime, formatNumber, formatPct, formatRupiah, formatRupiahShort } from "@/lib/format";
import { Button, ButtonLink, Card, CycleBadge, Field, inputClass, cx } from "@/components/ui";
import { LogoMark } from "@/components/brand";
import { EmptyState, useAction } from "@/components/app/kit";

export function AdminView() {
  const router = useRouter();
  const { role, loading } = useSession();
  const regionsQ = useRegions();
  const statsQ = useAdminStats(role === "ADMIN");
  const refresh = useRefreshCycle();
  const { busy, run } = useAction();
  const list = [...(regionsQ.data?.cycles ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const regions = regionsQ.data?.regions ?? [];
  const statsById = new Map((statsQ.data ?? []).map((s) => [s.cycleId, s]));
  const [tokenCycle, setTokenCycle] = useState<string>("");
  const [redirecting, setRedirecting] = useState(false);
  const selectedTokenCycle = tokenCycle || list[0]?.id || "";

  if (loading || regionsQ.isPending) return <div className="gutter py-24 text-center text-muted">Memuat halaman pengurus…</div>;
  if (redirecting) return <div className="gutter py-24 text-center text-muted">Membuka halaman tahun anggaran baru…</div>;

  if (role !== "ADMIN") {
    return (
      <section className="relative isolate overflow-hidden">
        <Image src={PHOTOS.kemenko} alt="" fill sizes="100vw" className="-z-10 object-cover opacity-20" />
        <div className="gutter flex min-h-[70svh] flex-col items-center justify-center py-20 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-ink text-white">
            <UserCog className="size-7" />
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-[-0.035em]">Halaman khusus Pengurus Desa (Admin)</h1>
          <p className="mt-3 max-w-md text-muted">Silakan masuk menggunakan akun pengurus desa untuk menyiapkan musyawarah tahun baru dan mencetak kartu suara keluarga.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/masuk?next=/admin" variant="primary" size="lg">
              Masuk akun pengurus
            </ButtonLink>
            <ButtonLink href="/sandbox" variant="outline" size="lg">
              Coba simulasi
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  const counts = {
    total: list.length,
    voting: list.filter((c) => c.status === "VOTING").length,
    published: list.filter((c) => c.status === "PUBLISHED").length,
  };

  return (
    <>
      <header className="gutter border-b border-line bg-white pt-10 pb-8 print:hidden">
        <p className="text-xs font-semibold tracking-[0.16em] text-sky-700 uppercase">Halaman Pengurus Desa</p>
        <div className="mt-2 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h1 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.02] font-extrabold tracking-[-0.04em]">Kelola musyawarah &amp; anggaran desa</h1>
          <dl className="flex gap-8">
            {[
              { k: "Tahun anggaran", v: counts.total },
              { k: "Warga memilih", v: counts.voting },
              { k: "Sudah terbit", v: counts.published },
            ].map((s) => (
              <div key={s.k}>
                <dt className="text-xs text-muted">{s.k}</dt>
                <dd className="num text-3xl font-bold">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      {list.length > 0 ? <TaskSection cycles={list} statsById={statsById} pending={statsQ.isPending} failed={statsQ.isError} onRetry={() => void statsQ.refetch()} onPickCycle={setTokenCycle} /> : null}

      <div className="gutter grid grid-cols-1 gap-8 py-8 xl:grid-cols-12 print:block print:p-0">
        <section className="flex flex-col gap-4 xl:col-span-8 print:hidden">
          <h2 className="text-lg font-bold">Daftar musyawarah &amp; anggaran</h2>
          {list.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="Belum ada tahun anggaran">
              Mulai tahun anggaran baru melalui formulir di sebelah kanan.
            </EmptyState>
          ) : (
            list.map((c) => <CycleRow key={c.id} cycle={c} stats={statsById.get(c.id)} busy={!!busy} run={run} refresh={refresh} />)
          )}
        </section>

        <aside className="xl:col-span-4 print:hidden">
          <CreateCycleForm
            regions={regions}
            busy={busy === "create"}
            onCreate={async (input) => {
              const c = await run(
                "create",
                async () => {
                  const regionId =
                    input.regionId ??
                    (await apiSend<RegionDto>("POST", "/api/regions", input.newRegion!)).id;
                  const cycle = await apiSend<BudgetCycleDto>("POST", "/api/cycles", { regionId, year: input.year });
                  await refresh();
                  return cycle;
                },
                "Tahun anggaran baru berhasil dibuat. Silakan lanjut mencatat daftar usulan warga.",
              );
              if (c) {
                setRedirecting(true);
                router.push(`/c/${c.id}/usulan`);
              }
            }}
          />
        </aside>

        <section id="kartu-suara" className="scroll-mt-24 xl:col-span-12">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end print:hidden">
            <div>
              <h2 className="text-lg font-bold">Cetak Kartu Suara Keluarga (KK)</h2>
              <p className="text-sm text-muted">Sistem membuat kode acak untuk tiap keluarga tanpa mencatat nama atau NIK. Kode asli hanya muncul satu kali saat dibuat—segera unduh PDF atau cetak.</p>
            </div>
            <select value={selectedTokenCycle} onChange={(e) => setTokenCycle(e.target.value)} className={cx(inputClass, "sm:w-64")} aria-label="Pilih desa dan tahun anggaran">
              {list.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.regionName} {c.year}
                </option>
              ))}
            </select>
          </div>
          {selectedTokenCycle ? <TokenGenerator key={selectedTokenCycle} cycle={list.find((c) => c.id === selectedTokenCycle)!} /> : null}
        </section>
      </div>
    </>
  );
}

/** Daftar pekerjaan lintas desa, ditaruh paling atas supaya pengurus langsung tahu harus mulai dari mana. */
function TaskSection({
  cycles,
  statsById,
  pending,
  failed,
  onRetry,
  onPickCycle,
}: {
  cycles: PublicCycleItem[];
  statsById: Map<string, AdminCycleStats>;
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  /** Dipanggil untuk tautan ke bagian kartu suara di halaman ini, agar desa yang benar langsung terpilih. */
  onPickCycle: (cycleId: string) => void;
}) {
  const tasks = cycles
    .flatMap((c) => {
      const stats = statsById.get(c.id);
      return stats ? adminTasks(c, stats).map((t) => ({ ...t, cycleId: c.id, place: `${c.regionName} · ${c.year}` })) : [];
    })
    .sort((a, b) => Number(a.tone === "ready") - Number(b.tone === "ready"));

  return (
    <section className="gutter pt-8 print:hidden" aria-labelledby="perlu-ditangani">
      <h2 id="perlu-ditangani" className="text-lg font-bold">
        Perlu ditangani sekarang{tasks.length > 0 ? <span className="num ml-2 text-muted">({tasks.length})</span> : null}
      </h2>
      {failed ? (
        <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-base">Daftar ini belum bisa dimuat. Periksa sambungan internet, lalu coba lagi.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        </Card>
      ) : pending ? (
        <p className="mt-4 text-muted">Memeriksa setiap desa…</p>
      ) : tasks.length === 0 ? (
        <Card className="mt-4 flex items-center gap-3 p-5">
          <CircleCheck className="size-6 shrink-0 text-ok" />
          <p className="text-base font-semibold">Semua sudah beres. Belum ada yang perlu ditangani.</p>
        </Card>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {tasks.map((t) => {
            const Icon = t.tone === "ready" ? CircleCheck : CircleAlert;
            return (
              <li key={t.key}>
                <Card className="flex h-full flex-col gap-4 p-5">
                  <div className="flex items-start gap-3">
                    <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-xl", t.tone === "ready" ? "bg-ok-50 text-ok" : "bg-warn-50 text-warn")}>
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-muted">{t.place}</p>
                      <p className="text-base leading-snug font-bold">{t.title}</p>
                      <p className="mt-1 text-sm text-muted">{t.desc}</p>
                    </div>
                  </div>
                  <ButtonLink href={t.href} onClick={t.href.startsWith("#") ? () => onPickCycle(t.cycleId) : undefined} variant="outline" size="sm" className="mt-auto sm:self-start">
                    {t.cta} <ArrowRight className="size-3.5" />
                  </ButtonLink>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Angka penting satu desa: partisipasi keluarga, lalu hasil perbandingan bila anggaran akhir sudah ada. */
function CycleFigures({ cycle, stats }: { cycle: PublicCycleItem; stats: AdminCycleStats }) {
  const isDraft = cycle.status === "DRAFT";
  const hasResult = cycle.status === "DIFFED" || cycle.status === "PUBLISHED";
  const share = stats.tokenCount > 0 ? Math.min(100, (stats.ballotCount / stats.tokenCount) * 100) : 0;
  return (
    <dl className="grid gap-x-6 gap-y-4 rounded-2xl bg-cloud p-4 sm:grid-cols-3">
      {isDraft ? (
        <>
          <Figure label="Usulan tercatat" value={formatNumber(stats.proposalCount)} />
          <Figure label="Kartu suara dibuat" value={formatNumber(stats.tokenCount)} />
        </>
      ) : (
        <div>
          <dt className="text-sm text-muted">Keluarga sudah memilih</dt>
          <dd>
            <span className="num text-xl font-bold">{formatNumber(stats.ballotCount)}</span>
            <span className="text-sm text-muted"> dari {formatNumber(stats.tokenCount)} kartu</span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <span className="block h-full rounded-full bg-sky" style={{ width: `${share}%` }} />
            </span>
          </dd>
        </div>
      )}
      {hasResult ? (
        <>
          <Figure label={`Usulan utama terwujud${stats.pendingReview > 0 ? " (sementara)" : ""}`} value={formatPct(cycle.alignmentScore)} />
          <Figure label="Kegiatan tambahan baru" value={formatRupiahShort(stats.injectedTotal)} />
        </>
      ) : null}
    </dl>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="num text-xl font-bold">{value}</dd>
    </div>
  );
}

type NextAction =
  | { label: string; icon: typeof Play; kind: "open" | "lock"; href?: never }
  | { label: string; href: string };

function nextAction(c: PublicCycleItem): NextAction {
  switch (c.status) {
    case "DRAFT":
      return { label: "Buka pemungutan suara", icon: Play, kind: "open" };
    case "VOTING":
      return { label: "Kunci hasil suara", icon: Lock, kind: "lock" };
    case "LOCKED":
      return { label: "Unggah anggaran akhir", href: `/c/${c.id}/v2/unggah` };
    case "DIFFED":
      return { label: "Terbitkan Berita Acara", href: `/c/${c.id}/laporan` };
    case "PUBLISHED":
      return { label: "Lihat Berita Acara", href: `/c/${c.id}/laporan` };
  }
}

const PHOTO_BY_REGION: Array<[RegExp, string]> = [
  [/Sukamaju/i, CASE_PHOTOS["sukamaju-2026"]!],
  [/Tembalang/i, CASE_PHOTOS["tembalang-2026"]!],
  [/Wanasari/i, CASE_PHOTOS["wanasari-2026"]!],
];

function CycleRow({ cycle, stats, busy, run, refresh }: { cycle: PublicCycleItem; stats?: AdminCycleStats; busy: boolean; run: ReturnType<typeof useAction>["run"]; refresh: () => Promise<void> }) {
  const idx = CYCLE_STATUSES.indexOf(cycle.status);
  const action = nextAction(cycle);
  const photo = PHOTO_BY_REGION.find(([re]) => re.test(cycle.regionName))?.[1] ?? PHOTOS.trem;
  return (
    <Card className="grid gap-4 overflow-hidden p-0 md:grid-cols-[180px_1fr]">
      <div className="relative hidden md:block">
        <Image src={photo} alt="" fill sizes="180px" className="object-cover" />
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link href={`/c/${cycle.id}`} className="text-lg font-bold hover:underline">
              {cycle.regionName} · {cycle.year}
            </Link>
            <p className="text-xs text-muted">
              {[cycle.district, cycle.regency].filter(Boolean).join(", ")} · dana desa {formatRupiahShort(cycle.ceilingBudget)} · dibuat {formatDateTime(cycle.createdAt)}
            </p>
          </div>
          <CycleBadge status={cycle.status} />
        </div>
        <div className="flex gap-1" aria-label={`Tahap ${idx + 1} dari ${CYCLE_STATUSES.length}`}>
          {CYCLE_STATUSES.map((s, i) => (
            <span key={s} className={cx("h-1.5 flex-1 rounded-full", i <= idx ? "bg-sky" : "bg-line")} />
          ))}
        </div>
        {stats ? <CycleFigures cycle={cycle} stats={stats} /> : null}
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
          {action.href !== undefined ? (
            <ButtonLink href={action.href} variant="outline" size="sm">
              {action.label} <ArrowRight className="size-3.5" />
            </ButtonLink>
          ) : (
            <Button
              variant="sky"
              size="sm"
              disabled={busy}
              onClick={() => {
                if (action.kind === "open")
                  void run("open", async () => {
                    await apiSend("POST", `/api/cycles/${cycle.id}/open-voting`);
                    await refresh();
                  }, `Pemungutan suara ${cycle.regionName} dibuka.`);
                else if (window.confirm("Kunci hasil pemungutan suara warga sekarang? Setelah dikunci, suara tidak bisa diubah lagi."))
                  void run("lock", async () => {
                    await apiSend("POST", `/api/cycles/${cycle.id}/lock-v1`);
                    await refresh();
                  }, "Hasil suara warga berhasil dikunci.");
              }}
            >
              <action.icon className="size-3.5" /> {action.label}
            </Button>
          )}
          <ButtonLink href={`/c/${cycle.id}`} variant="ghost" size="sm">
            Buka halaman desa
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}

interface CreateInput {
  regionId: string | null;
  newRegion: { name: string; type: RegionType; district: string; regency: string; ceilingBudget: number } | null;
  year: number;
}

function CreateCycleForm({ regions, onCreate, busy }: { regions: RegionDto[]; onCreate: (input: CreateInput) => void; busy: boolean }) {
  const [regionId, setRegionId] = useState<string>("new");
  const [form, setForm] = useState({ name: "", type: "DESA" as RegionType, district: "", regency: "", ceiling: "", year: "2027" });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const ceiling = Number(form.ceiling.replace(/\D/g, "")) || 0;
  const isNew = regionId === "new";
  return (
    <Card className="p-6 xl:sticky xl:top-24">
      <h2 className="text-lg font-bold">Mulai tahun anggaran baru</h2>
      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isNew) {
            onCreate({ regionId, newRegion: null, year: Number(form.year) });
            return;
          }
          const prefix = form.type === "DESA" ? "Desa" : "Kelurahan";
          const name = form.name.trim().replace(/^(desa|kelurahan)\s+/i, "");
          onCreate({
            regionId: null,
            newRegion: { name: `${prefix} ${name}`, type: form.type, district: form.district.trim(), regency: form.regency.trim(), ceilingBudget: ceiling },
            year: Number(form.year),
          });
        }}
      >
        <Field label="Desa / Kelurahan">
          <select value={regionId} onChange={(e) => setRegionId(e.target.value)} className={inputClass}>
            <option value="new">+ Tambah desa / kelurahan baru</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        {isNew ? (
          <>
            <div className="grid grid-cols-[8rem_1fr] gap-3">
              <Field label="Jenis">
                <select value={form.type} onChange={(e) => set("type", e.target.value)} className={inputClass}>
                  <option value="DESA">Desa</option>
                  <option value="KELURAHAN">Kelurahan</option>
                </select>
              </Field>
              <Field label="Nama wilayah">
                <input required minLength={3} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Mekarsari" className={inputClass} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kecamatan">
                <input required value={form.district} onChange={(e) => set("district", e.target.value)} placeholder="Kec. Cibeber" className={inputClass} />
              </Field>
              <Field label="Kabupaten / Kota">
                <input required value={form.regency} onChange={(e) => set("regency", e.target.value)} placeholder="Kab. Cianjur" className={inputClass} />
              </Field>
            </div>
            <Field label="Perkiraan dana desa (Rp)" hint={ceiling > 0 ? formatRupiah(ceiling) : "Ketik angkanya saja tanpa titik."}>
              <input required inputMode="numeric" value={form.ceiling} onChange={(e) => set("ceiling", e.target.value.replace(/\D/g, ""))} placeholder="1250000000" className={cx(inputClass, "num")} />
            </Field>
          </>
        ) : null}
        <Field label="Tahun anggaran">
          <input required inputMode="numeric" value={form.year} onChange={(e) => set("year", e.target.value.replace(/\D/g, "").slice(0, 4))} className={cx(inputClass, "num")} />
        </Field>
        <button
          type="submit"
          disabled={busy || (isNew && ceiling <= 0) || Number(form.year) < 2020}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-scarlet px-6 text-sm font-semibold text-white transition hover:bg-scarlet-600 disabled:opacity-50"
        >
          <Plus className="size-4" /> Mulai tahun anggaran
        </button>
      </form>
    </Card>
  );
}

interface GeneratedTokens {
  count: number;
  tokens: { label: string; token: string }[];
  loginUrl: string;
  cardsPdfDataUrl: string;
}

function TokenGenerator({ cycle }: { cycle: PublicCycleItem }) {
  const { busy, run } = useAction();
  const [count, setCount] = useState("10");
  const [prefix, setPrefix] = useState("RW01");
  const [result, setResult] = useState<GeneratedTokens | null>(null);
  const generate = () =>
    run(
      "tokens",
      async () => {
        const out = await apiSend<GeneratedTokens>("POST", `/api/cycles/${cycle.id}/tokens`, { count: Number(count), prefix });
        setResult(out);
      },
      "Kartu suara berhasil dibuat. Segera unduh PDF atau cetak sekarang karena kode tidak bisa ditampilkan lagi.",
    );
  return (
    <div className="mt-5 flex flex-col gap-4">
      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end print:hidden">
        <Field label="Jumlah keluarga (KK)">
          <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, "").slice(0, 3))} className={cx(inputClass, "num sm:w-36")} />
        </Field>
        <Field label="Kode wilayah (mis. RT/RW)">
          <input value={prefix} onChange={(e) => setPrefix(e.target.value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20))} className={cx(inputClass, "sm:w-44")} />
        </Field>
        <Button variant="dark" disabled={!!busy || !(Number(count) >= 1 && Number(count) <= 500)} onClick={() => void generate()}>
          <Plus className="size-4" /> Buat kartu suara
        </Button>
        {result ? (
          <>
            <a href={result.cardsPdfDataUrl} download={`kartu-suara-${cycle.regionName.replace(/\s+/g, "-").toLowerCase()}-${cycle.year}.pdf`} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-semibold hover:border-ink/40">
              <Download className="size-4" /> Unduh PDF Kartu
            </a>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="size-4" /> Cetak
            </Button>
          </>
        ) : null}
      </Card>
      {result ? <TokenCards regionName={cycle.regionName} year={cycle.year} cycleId={cycle.id} tokens={result.tokens} /> : null}
    </div>
  );
}

function TokenCards({ regionName, year, cycleId, tokens }: { regionName: string; year: number; cycleId: string; tokens: { label: string; token: string }[] }) {
  // QR hanya memuat tautan masuk + ID siklus. Token tidak ditaruh di URL agar tidak tercatat di riwayat/log.
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void QRCode.toDataURL(`${window.location.origin}/masuk?cycleId=${cycleId}`, { margin: 0, width: 200, color: { dark: "#0b1f33", light: "#ffffff" } }).then((u) => alive && setQr(u));
    return () => {
      alive = false;
    };
  }, [cycleId]);

  return (
    <div className="print-sheet mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-2 print:gap-[6mm] print:p-[12mm]">
      {tokens.map(({ token: t, label }) => (
        <div key={t} className="relative flex break-inside-avoid overflow-hidden rounded-2xl border border-line bg-white">
          <div className="w-2 shrink-0 bg-sky" />
          <div className="flex flex-1 items-center gap-4 p-5">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-xs font-bold tracking-[0.12em] text-muted uppercase">
                <LogoMark /> Kartu Suara Keluarga (KK)
              </p>
              <p className="mt-2 text-sm font-semibold">
                {regionName} · Musyawarah {year} · {label}
              </p>
              <p className="mt-3 font-mono text-xl font-bold tracking-[0.12em]">{t}</p>
              <p className="mt-2 text-xs leading-snug text-muted">Pindai kode QR dengan HP atau buka halaman Masuk, lalu ketik kode di atas. Satu kartu untuk satu keluarga (100 poin suara). Mohon simpan baik-baik.</p>
            </div>
            <div className="size-24 shrink-0 rounded-lg border border-line p-1.5">
              {qr ? <img src={qr} alt={`QR halaman masuk ${regionName}`} className="size-full" /> : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
