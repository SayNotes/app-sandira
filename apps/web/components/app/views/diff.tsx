"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Download,
  FileQuestion,
  GitCompareArrows,
  HelpCircle,
  Link2,
  MessageSquare,
  ShieldCheck,
  Unlink,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  DIFF_STATUS_LABELS,
  REASON_TAGS,
  REASON_TAG_LABELS,
  ROLE_LABELS,
  type DiffStatus,
  type ReasonTag,
} from "@sandira/shared/enums";
import { MAX_REASON_NOTE_LENGTH, MIN_REASON_NOTE_LENGTH } from "@sandira/shared/constants";
import { requiresOfficialReason } from "@sandira/engine/diff";
import type { DiffRowViewDto } from "@sandira/shared";
import { apiDownload, apiSend } from "@/lib/api/client";
import { useDiff, useDiffHistory } from "@/lib/api/hooks";
import type { CategoryBreakdown, DiffView as DiffViewData } from "@/lib/api/types";
import { formatDateTime, formatNumber, formatPct, formatRupiah, formatRupiahShort, formatSignedPct, formatSignedRupiah } from "@/lib/format";
import { Button, ButtonLink, Card, DIFF_STYLE, Field, StatusChip, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { useGuide } from "../guide";
import { ContentLoading, Drawer, EmptyState, HashBadge, Notice, PageHeader, useAction } from "../kit";
import { AuditorGuide, ReasonGuide } from "./diff-guide";

type Filter = DiffStatus | "ALL" | "PENDING" | "NEEDS_REASON";

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "ALL", label: "Semua" },
  { key: "MATCHED", label: DIFF_STATUS_LABELS.MATCHED },
  { key: "MODIFIED", label: DIFF_STATUS_LABELS.MODIFIED },
  { key: "DROPPED", label: DIFF_STATUS_LABELS.DROPPED },
  { key: "INJECTED", label: DIFF_STATUS_LABELS.INJECTED },
  { key: "OUT_OF_SCOPE", label: DIFF_STATUS_LABELS.OUT_OF_SCOPE },
  { key: "PENDING", label: "Perlu Dicek BPD" },
  { key: "NEEDS_REASON", label: "Belum Ada Penjelasan" },
];

type Row = DiffRowViewDto;

const SAMPLE_REASON =
  "Dana desa tahun ini lebih kecil dari perkiraan awal, sehingga kegiatan ini ditunda dan akan diusulkan kembali pada musyawarah tahun depan.";

function needsReason(row: Row): boolean {
  return requiresOfficialReason(row.status) && row.reason === null;
}

export function DiffView() {
  const { id, cycle, role, isSandbox } = useCycleCtx();
  const guide = useGuide();
  const diffQ = useDiff(id, cycle.status === "DIFFED" || cycle.status === "PUBLISHED");
  const data = diffQ.data ?? null;
  const params = useSearchParams();
  const filter = (params.get("status") as Filter | null) ?? "ALL";
  const openId = params.get("baris");
  const summary = data?.summary ?? null;
  const allRows = useMemo(() => data?.rows ?? [], [data]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(window.location.search);
    if (value === null) next.delete(key);
    else next.set(key, value);
    // Saringan & baris terbuka hanya urusan layar ini: cukup ganti alamatnya, tanpa meminta halaman lagi ke server.
    window.history.replaceState(null, "", `${window.location.pathname}${next.size ? `?${next}` : ""}`);
  };

  // Segel & nomor revisi sudah ada di ringkasan desa. Kepala halaman tampil utuh sejak awal, jadi tidak bertambah tinggi
  // dan mendorong isi di bawahnya saat baris perbandingan selesai dimuat.
  const header = (
    <PageHeader
      kicker="Perbandingan Anggaran"
      title="Usulan warga dibanding anggaran akhir desa"
      actions={
        <>
          <HashBadge hash={cycle.v1Hash} label="Segel Suara" />
          <HashBadge hash={cycle.v2Hash} label={`Segel Anggaran ke-${cycle.v2Revision}`} />
          <Button variant="outline" size="sm" onClick={() => void apiDownload(`/api/cycles/${id}/diff/export.csv`, `sandira-perbandingan-${id.slice(0, 8)}-v${cycle.v2Revision}.csv`)}>
            <Download className="size-4" /> Unduh Tabel (CSV)
          </Button>
        </>
      }
    />
  );

  if (diffQ.isPending && (cycle.status === "DIFFED" || cycle.status === "PUBLISHED")) {
    return (
      <>
        {header}
        <ContentLoading />
      </>
    );
  }

  if (!summary || !data) {
    return (
      <>
        <PageHeader kicker="Perbandingan Anggaran" title="Usulan warga dibanding anggaran akhir desa" />
        <div className="gutter py-8">
          <EmptyState
            icon={GitCompareArrows}
            title="Belum ada anggaran yang dibandingkan"
            action={
              cycle.status === "LOCKED" ? (
                <ButtonLink href={`/c/${id}/v2/unggah`} variant="primary">
                  Unggah anggaran akhir desa <ArrowRight className="size-4" />
                </ButtonLink>
              ) : null
            }
          >
            {cycle.status === "LOCKED" ? "Hasil suara warga sudah dikunci. Perangkat desa tinggal mengunggah dokumen anggaran akhir desa." : "Perbandingan akan muncul setelah warga selesai memilih dan perangkat desa mengunggah anggaran akhir."}
          </EmptyState>
        </div>
      </>
    );
  }

  const rows = allRows.filter((r) => {
    if (filter === "ALL") return true;
    if (filter === "PENDING") return r.reviewState === "PENDING";
    if (filter === "NEEDS_REASON") return needsReason(r);
    return r.status === filter;
  });
  const countFor = (f: Filter) =>
    f === "ALL" ? allRows.length : f === "PENDING" ? summary.pendingReview : f === "NEEDS_REASON" ? summary.missingReason : summary.counts[f];
  const openRow = allRows.find((r) => r.id === openId) ?? null;

  return (
    <>
      {header}

      <div className="gutter flex flex-col gap-6 py-6">
        <div className="grid gap-4 lg:grid-cols-12">
          <ScoreCard data={data} />
          <Card className="flex flex-col justify-between gap-4 p-6 lg:col-span-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-muted uppercase">Kegiatan tambahan baru</p>
              <p className="num mt-2 text-4xl font-bold tracking-tight text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
              <p className="mt-1 text-sm text-muted">{summary.counts.INJECTED} kegiatan masuk anggaran akhir tanpa ada di daftar usulan warga.</p>
            </div>
            <button type="button" onClick={() => setParam("status", "INJECTED")} className="min-h-11 self-start text-sm font-semibold text-inject hover:underline">
              Lihat kegiatan baru →
            </button>
          </Card>
          <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line p-0 lg:col-span-4">
            {[
              { k: "PENDING" as Filter, label: "Perlu dicek BPD", value: summary.pendingReview, tone: "text-warn", icon: HelpCircle },
              { k: "NEEDS_REASON" as Filter, label: "Belum diberi penjelasan", value: summary.missingReason, tone: "text-scarlet-700", icon: FileQuestion },
            ].map(({ k, label, value, tone, icon: Icon }) => (
              <button key={k} type="button" onClick={() => setParam("status", k)} className="flex flex-col gap-2 bg-white p-5 text-left transition hover:bg-cloud">
                <Icon className={cx("size-5", tone)} />
                <span className={cx("num text-3xl font-bold", value > 0 ? tone : "text-ok")}>{value}</span>
                <span className="text-xs text-muted">{label}</span>
              </button>
            ))}
            <div className="col-span-2 flex items-center gap-3 bg-white px-5 py-3 text-xs text-muted">
              {summary.pendingReview + summary.missingReason === 0 ? (
                <>
                  <Check className="size-4 text-ok" /> Semua kegiatan sudah lengkap. Berita Acara siap diterbitkan.
                </>
              ) : (
                <>
                  <AlertCircle className="size-4 text-warn" /> Lengkapi pemeriksaan BPD dan penjelasan perubahan sebelum menerbitkan Berita Acara.
                </>
              )}
            </div>
          </Card>
        </div>

        <CategoryChart items={data.categoryBreakdown} />

        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-1 md:-mx-8 md:px-8 xl:mx-0 xl:px-0" role="tablist" aria-label="Saring status">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            const n = countFor(f.key);
            return (
              <button
                key={f.key}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setParam("status", f.key === "ALL" ? null : f.key)}
                className={cx(
                  "flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
                  active ? "bg-ink text-white ring-ink" : "bg-white text-ink ring-line hover:ring-ink/30",
                )}
              >
                {f.key !== "ALL" && f.key !== "PENDING" && f.key !== "NEEDS_REASON" ? <span className={cx("size-2 rounded-full", DIFF_STYLE[f.key].bar)} /> : null}
                {f.label}
                <span className={cx("num rounded-full px-1.5 text-xs", active ? "bg-white/20" : "bg-cloud text-muted")}>{n}</span>
              </button>
            );
          })}
        </div>

        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1fr)_13rem_minmax(0,1fr)] border-b border-line bg-cloud text-xs font-semibold tracking-wide text-muted uppercase md:grid">
            <div className="px-5 py-3">Usulan Warga (Hasil Musyawarah)</div>
            <div className="px-3 py-3 text-center">Keputusan Anggaran</div>
            <div className="px-5 py-3">Anggaran Akhir Desa (APBDes)</div>
          </div>
          {rows.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted">Tidak ada kegiatan untuk pilihan ini.</p>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <DiffRowItem key={r.id} row={r} onOpen={() => setParam("baris", r.id)} />
              ))}
            </ul>
          )}
        </Card>
      </div>

      <RowDrawer row={openRow} rows={allRows} onClose={() => setParam("baris", null)} draft={guide.active && role === "PERANGKAT" ? SAMPLE_REASON : ""} />

      {isSandbox && cycle.status === "DIFFED" && role === "PERANGKAT" ? (
        <ReasonGuide key={`alasan-${guide.run}`} cycleId={id} summary={summary} rows={allRows} openRow={openRow} onCloseRow={() => setParam("baris", null)} />
      ) : null}
      {isSandbox && cycle.status === "DIFFED" && role === "AUDITOR" ? (
        <AuditorGuide key={`periksa-${guide.run}`} cycleId={id} summary={summary} rows={allRows} openRow={openRow} onCloseRow={() => setParam("baris", null)} />
      ) : null}
    </>
  );
}

function ScoreCard({ data }: { data: DiffViewData }) {
  const s = data.summary!;
  const votes = data.alignmentVotes!;
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <Card data-guide="skor" className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 overflow-hidden border-0 bg-ink p-5 text-white sm:gap-x-6 sm:p-6 lg:col-span-5">
      <svg viewBox="0 0 120 120" className="size-20 shrink-0 sm:row-span-2 sm:size-36 lg:size-24 xl:size-36 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="12" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#2C99D6" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(s.alignmentScore / 100) * c} ${c}`} className="transition-[stroke-dasharray] duration-700" />
      </svg>
      <div className="sm:self-end">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold tracking-wider text-white/60 uppercase">
          Kesesuaian dengan Usulan Warga
          {s.isProvisional ? <span className="rounded-full bg-warn px-2 py-0.5 text-xs text-white normal-case">sementara</span> : null}
        </p>
        <p className="num mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{formatPct(s.alignmentScore)}</p>
      </div>
      <p className="col-span-2 max-w-sm text-sm leading-relaxed text-white/75 sm:col-span-1 sm:col-start-2 sm:self-start">
        Skor <b className="text-white">berbobot suara</b>:{" "}
        <b className="num text-white">
          {formatNumber(votes.realizedVotes)} dari {formatNumber(votes.totalVotes)} suara
        </b>{" "}
        pada {votes.topCount} usulan teratas warga. Disetujui dihitung penuh, berubah biaya setengah, dicoret nol.
      </p>
    </Card>
  );
}

function CategoryChart({ items }: { items: CategoryBreakdown[] }) {
  const byCat = new Map(items.map((i) => [i.category, i]));
  const data = CATEGORIES.map((cat) => ({
    cat,
    v1: byCat.get(cat)?.budgetV1 ?? 0,
    v2: byCat.get(cat)?.budgetV2 ?? 0,
  })).filter((d) => d.v1 + d.v2 > 0);
  const max = Math.max(1, ...data.flatMap((d) => [d.v1, d.v2]));
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <p className="font-bold">Perbandingan dana per bidang kegiatan</p>
        <p className="flex items-center gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sky" /> Usulan warga</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-ink" /> Anggaran akhir desa</span>
        </p>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
        {data.map((d) => (
          <div key={d.cat} className="grid grid-cols-1 items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
            <span className="text-muted max-sm:font-medium max-sm:text-ink sm:truncate" title={CATEGORY_LABELS[d.cat]}>{CATEGORY_LABELS[d.cat]}</span>
            <div className="flex flex-col gap-1">
              {[
                { value: d.v1, bar: "bg-sky" },
                { value: d.v2, bar: "bg-ink" },
              ].map(({ value, bar }) => (
                <div key={bar} className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className={cx("h-2.5 rounded-full", bar)} style={{ width: `${(value / max) * 100}%`, minWidth: value ? 4 : 0 }} />
                  </div>
                  <span className="num w-16 shrink-0 text-xs whitespace-nowrap text-muted">{formatRupiahShort(value)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DiffRowItem({ row, onOpen }: { row: Row; onOpen: () => void }) {
  const a = row.v1;
  const b = row.v2;
  const reason = row.reason;
  const missing = needsReason(row);
  const style = DIFF_STYLE[row.status];
  return (
    <li data-guide={`baris-${row.id}`}>
      <button type="button" onClick={onOpen} className="group relative grid w-full grid-cols-1 text-left transition hover:bg-cloud/80 md:grid-cols-[minmax(0,1fr)_13rem_minmax(0,1fr)]">
        <span className={cx("absolute inset-y-0 left-0 w-1", style.bar)} aria-hidden />
        <div className="px-5 pt-4 pb-3 md:pl-6 md:py-4">
          <p className="mb-0.5 text-xs font-semibold text-sky-700 md:hidden">Usulan warga{a ? ` · urutan #${a.rank}` : ""}</p>
          {a ? (
            <div className="flex gap-3">
              <span className="num hidden w-8 shrink-0 pt-0.5 font-mono text-xs text-muted md:block">#{a.rank}</span>
              <div className="min-w-0">
                <p className={cx("font-semibold", row.status === "DROPPED" && "text-scarlet-700 line-through decoration-scarlet/40")}>{a.title}</p>
                <p className="num mt-0.5 text-xs text-muted">
                  {a.code} · {a.location} · {formatRupiah(a.budget)} · <span className="whitespace-nowrap">{a.votes} suara</span>
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted italic md:pl-11 md:text-xs">Tidak ada di daftar usulan warga</p>
          )}
        </div>
        <div className="flex flex-row flex-wrap items-center gap-2 px-5 pb-3 md:flex-col md:justify-center md:px-3 md:py-4">
          <StatusChip status={row.status} deltaPct={row.deltaPct} />
          <span className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
            {row.matchMethod === "CODE" ? <span className="rounded bg-cloud px-1.5 py-0.5 font-semibold text-muted">nomor sama</span> : null}
            {row.matchMethod === "AUTO" && row.confidence !== null ? (
              <span className={cx("num rounded px-1.5 py-0.5 font-semibold", row.confidence >= 0.8 ? "bg-sky-50 text-sky-700" : "bg-warn-50 text-warn")}>
                nama mirip {Math.round(row.confidence * 100)}%
              </span>
            ) : null}
            {row.matchMethod === "MANUAL" ? <span className="rounded bg-ink px-1.5 py-0.5 font-semibold text-white">dipasangkan BPD</span> : null}
            {row.deltaPct !== null && row.deltaPct !== 0 ? <span className={cx("num font-semibold", style.text)}>{formatSignedPct(row.deltaPct)}</span> : null}
          </span>
        </div>
        <div className="px-5 pb-4 md:py-4">
          <p className="mb-0.5 text-xs font-semibold text-ink-soft md:hidden">Anggaran akhir desa{b ? ` · baris ${b.sourceRow}` : ""}</p>
          {b ? (
            <div className="flex gap-3">
              <span className="num hidden w-14 shrink-0 pt-0.5 text-xs text-muted md:block">Baris {b.sourceRow}</span>
              <div className="min-w-0">
                <p className={cx("font-semibold", row.status === "INJECTED" && "text-inject")}>{b.title}</p>
                <p className="num mt-0.5 text-xs text-muted">
                  {b.location} · {formatRupiah(b.budget)} · {b.kind}
                  {b.fundingSource ? ` · ${b.fundingSource}` : ""}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted italic md:pl-13 md:text-xs">Tidak masuk ke anggaran akhir desa</p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5 md:pl-13">
            {row.reviewState === "PENDING" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn-50 px-2 py-0.5 text-xs font-semibold text-warn ring-1 ring-warn/20">
                <HelpCircle className="size-3" /> Perlu Dicek BPD
              </span>
            ) : null}
            {row.reviewState === "CONFIRMED" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok">
                <ShieldCheck className="size-3" /> Sudah dicek BPD
              </span>
            ) : null}
            {missing ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-scarlet-50 px-2 py-0.5 text-xs font-semibold text-scarlet-700 ring-1 ring-scarlet/20">
                <FileQuestion className="size-3" /> Belum Ada Penjelasan
              </span>
            ) : null}
            {reason ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-cloud px-2 py-0.5 text-xs font-semibold text-ink-soft">
                <Check className="size-3" /> {REASON_TAG_LABELS[reason.tag]}
              </span>
            ) : null}
            {row.clarificationsOpen > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-700">
                <MessageSquare className="size-3" /> {row.clarificationsOpen} pertanyaan warga
              </span>
            ) : null}
          </div>
        </div>
      </button>
    </li>
  );
}

/** `draft`: contoh penjelasan yang sudah terisi saat latihan terpandu; pengguna bebas mengubahnya. */
function RowDrawer({ row, rows, onClose, draft }: { row: Row | null; rows: Row[]; onClose: () => void; draft: string }) {
  const { id, cycle, can, refresh } = useCycleCtx();
  const { busy, run } = useAction();
  const historyQ = useDiffHistory(id, row?.id ?? null);
  const [tag, setTag] = useState<ReasonTag>("KETERBATASAN_PAGU");
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [pairWith, setPairWith] = useState("");
  const [lastRow, setLastRow] = useState<string | null>(null);

  if ((row?.id ?? null) !== lastRow) {
    setLastRow(row?.id ?? null);
    const r = row?.reason ?? null;
    setTag(r?.tag ?? "KETERBATASAN_PAGU");
    setNote(r?.note ?? draft);
    setLink(r?.link ?? "");
    setQuestion("");
    setPairWith("");
  }
  if (!row) return null;

  const a = row.v1;
  const b = row.v2;
  const reason = row.reason;
  const clar = historyQ.data?.clarifications ?? [];
  const reasonHistory = (historyQ.data?.history ?? []).filter((h) => h.action === "REASON_SET");
  const injected = rows.filter((r) => r.status === "INJECTED");
  const canReview = can("diff.review") && cycle.status === "DIFFED";
  const canReason = can("reason.set") && requiresOfficialReason(row.status) && cycle.status === "DIFFED";
  const mutate = async (fn: () => Promise<unknown>) => {
    await fn();
    await refresh();
  };

  return (
    <Drawer open onClose={onClose} width="max-w-2xl" title={<span className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3"><StatusChip status={row.status} deltaPct={row.deltaPct} /> <span className="line-clamp-2 leading-snug">{a?.title ?? b?.title}</span></span>}>
      <div className="flex flex-col gap-4 p-4 sm:gap-6 sm:p-6">
        <div data-guide="sanding" className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-semibold tracking-wider text-sky-700 uppercase">Usulan Warga</p>
            {a ? (
              <>
                <p className="mt-2 font-semibold">{a.title}</p>
                <p className="mt-1 text-xs text-muted">{a.code} · {CATEGORY_LABELS[a.category]}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div><dt className="text-muted">Urutan suara</dt><dd className="num font-bold">#{a.rank}</dd></div>
                  <div><dt className="text-muted">Jumlah suara</dt><dd className="num font-bold">{a.votes} ({a.voterCount} keluarga)</dd></div>
                  <div><dt className="text-muted">Lokasi</dt><dd className="font-semibold">{a.location}</dd></div>
                  <div><dt className="text-muted">Perkiraan biaya</dt><dd className="num font-semibold">{formatRupiah(a.budget)}</dd></div>
                </dl>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted italic">Kegiatan ini tidak ada dalam daftar usulan musyawarah warga.</p>
            )}
          </div>
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-semibold tracking-wider text-ink uppercase">Anggaran Akhir Desa</p>
            {b ? (
              <>
                <p className="mt-2 font-semibold">{b.title}</p>
                <p className="mt-1 text-xs text-muted">Baris {b.sourceRow} · {CATEGORY_LABELS[b.category]}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div><dt className="text-muted">Jenis kegiatan</dt><dd className="font-semibold">{b.kind}</dd></div>
                  <div><dt className="text-muted">Sumber dana</dt><dd className="font-semibold">{b.fundingSource ?? "—"}</dd></div>
                  <div><dt className="text-muted">Lokasi</dt><dd className="font-semibold">{b.location}</dd></div>
                  <div><dt className="text-muted">Dana disetujui</dt><dd className="num font-semibold">{formatRupiah(b.budget)}</dd></div>
                </dl>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted italic">Kegiatan ini tidak masuk dalam anggaran akhir desa.</p>
            )}
          </div>
        </div>

        {row.delta !== null ? (
          <div className={cx("flex items-center justify-between rounded-2xl p-4 text-sm", DIFF_STYLE[row.status].chip)}>
            <span className="font-semibold">Selisih biaya</span>
            <span className="num font-bold">
              {formatSignedRupiah(row.delta)} ({formatSignedPct(row.deltaPct)})
            </span>
          </div>
        ) : null}

        {/* pencocokan */}
        {row.v1 && row.v2 ? (
          <section data-guide="putusan" className="rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="font-bold">Pemeriksaan kesamaan kegiatan</p>
              <span className="text-xs text-muted">
                {row.matchMethod === "CODE" ? "Nomor usulan sama persis" : row.matchMethod === "MANUAL" ? "Dipasangkan langsung oleh BPD" : `Kemiripan nama kegiatan ${Math.round((row.confidence ?? 0) * 100)}%`}
              </span>
            </div>
            {row.confidence !== null ? (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-cloud">
                <div className={cx("h-full rounded-full", row.confidence >= 0.8 ? "bg-sky" : "bg-warn")} style={{ width: `${row.confidence * 100}%` }} />
              </div>
            ) : null}
            {row.reviewState === "PENDING" ? (
              <div className="mt-4 flex flex-col gap-3">
                <Notice tone="warn" title="Perlu diperiksa Pengawas Desa (BPD).">Nama kegiatan di usulan warga dan di anggaran desa cukup mirip (55%–80%), tetapi belum tentu sama. Nilai kesesuaian masih sementara sampai BPD memastikan.</Notice>
                {canReview ? (
                  <div data-guide="putusan-tombol" className="flex flex-col gap-2 sm:flex-row">
                    <Button variant="sky" size="sm" disabled={!!busy} onClick={() => run("confirm", () => mutate(() => apiSend("POST", `/api/diff/${row.id}/review`, { decision: "CONFIRM" })), "Kegiatan dipastikan sama oleh BPD.")}>
                      <Check className="size-4" /> Ya, ini kegiatan yang sama
                    </Button>
                    <Button variant="outline" size="sm" disabled={!!busy} onClick={async () => { const ok = await run("reject", () => mutate(() => apiSend("POST", `/api/diff/${row.id}/review`, { decision: "REJECT" })).then(() => true), "Kegiatan dipisahkan menjadi Usulan Dicoret dan Kegiatan Baru."); if (ok) onClose(); }}>
                      <X className="size-4" /> Bukan, pisahkan jadi dua
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted">Hanya {ROLE_LABELS.AUDITOR} yang boleh memutuskan bagian ini agar pemeriksaan tetap adil dan bebas kepentingan.</p>
                )}
              </div>
            ) : row.reviewState === "CONFIRMED" ? (
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-ok"><ShieldCheck className="size-4" /> Sudah dipastikan oleh Pengawas Desa (BPD)</p>
            ) : null}
          </section>
        ) : null}

        {row.status === "DROPPED" && canReview && injected.length > 0 ? (
          <section className="rounded-2xl border border-line bg-white p-4">
            <p className="font-bold">Pasangkan dengan kegiatan baru</p>
            <p className="mt-1 text-sm text-muted">Jika usulan warga ini sebenarnya tetap dijalankan di anggaran desa tetapi ditulis dengan nama yang berbeda, pasangkan dengan salah satu kegiatan baru di bawah.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select value={pairWith} onChange={(e) => setPairWith(e.target.value)} className={inputClass}>
                <option value="">Pilih kegiatan tambahan baru…</option>
                {injected.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.v2?.title} · {formatRupiahShort(r.v2?.budget ?? 0)}
                  </option>
                ))}
              </select>
              <Button variant="dark" disabled={!pairWith || !!busy} onClick={async () => { const ok = await run("pair", () => mutate(() => apiSend("POST", `/api/cycles/${id}/diff/manual-match`, { droppedDiffId: row.id, injectedDiffId: pairWith })).then(() => true), "Kegiatan berhasil dipasangkan."); if (ok) onClose(); }}>
                <Link2 className="size-4" /> Pasangkan
              </Button>
            </div>
          </section>
        ) : null}

        {/* alasan resmi */}
        {requiresOfficialReason(row.status) ? (
          <section data-guide="alasan" className="rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="font-bold">Penjelasan resmi perangkat desa</p>
              {reason ? <span className="text-xs text-muted">perubahan ke-{reason.version}</span> : <span className="rounded-full bg-scarlet-50 px-2 py-0.5 text-xs font-semibold text-scarlet-700">Belum Ada Penjelasan</span>}
            </div>
            {reason ? (
              <div data-guide="alasan-tersimpan" className="mt-3 rounded-xl bg-cloud p-4 text-sm">
                <p className="font-semibold">{REASON_TAG_LABELS[reason.tag]}</p>
                <p className="mt-1 leading-relaxed text-ink-soft">{reason.note}</p>
                <p className="mt-2 text-xs text-muted">
                  {reason.updatedByName ?? ROLE_LABELS.PERANGKAT} · {formatDateTime(reason.updatedAt)}
                  {reason.link ? (
                    <>
                      {" · "}
                      <a href={reason.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 underline">lihat dokumen pendukung</a>
                    </>
                  ) : null}
                </p>
              </div>
            ) : null}
            {reasonHistory.length > 1 ? (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-muted">Lihat {reasonHistory.length - 1} penjelasan sebelumnya</summary>
                <ol className="mt-2 flex flex-col gap-2">
                  {reasonHistory.slice(1).map((h) => {
                    const p = h.payload as { version?: number; reasonTag?: ReasonTag; note?: string };
                    return (
                      <li key={h.seq} className="rounded-lg border border-line p-3 text-xs">
                        <b>Ke-{p.version ?? "?"} · {p.reasonTag ? REASON_TAG_LABELS[p.reasonTag] : "—"}</b> — {p.note}
                        <span className="block text-muted">{formatDateTime(h.createdAt)}</span>
                      </li>
                    );
                  })}
                </ol>
              </details>
            ) : null}
            {canReason ? (
              <form
                className="mt-4 flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run("reason", () => mutate(() => apiSend("PATCH", `/api/diff/${row.id}/reason`, { reasonTag: tag, note: note.trim(), link: link.trim() || null })), "Penjelasan resmi berhasil disimpan dan dicatat di riwayat perubahan.");
                }}
              >
                <Field label="Alasan perubahan">
                  <select value={tag} onChange={(e) => setTag(e.target.value as ReasonTag)} className={inputClass}>
                    {REASON_TAGS.map((t) => (
                      <option key={t} value={t}>{REASON_TAG_LABELS[t]}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Penjelasan lengkap untuk warga" hint={`${note.trim().length}/${MAX_REASON_NOTE_LENGTH} huruf · minimal ${MIN_REASON_NOTE_LENGTH} huruf`} error={note.trim().length > 0 && note.trim().length < MIN_REASON_NOTE_LENGTH ? `Penjelasan masih ${note.trim().length} huruf. Minimal ${MIN_REASON_NOTE_LENGTH} huruf.` : null}>
                  <textarea rows={4} value={note} maxLength={MAX_REASON_NOTE_LENGTH} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Dana Desa tahun 2026 berkurang 12%, sehingga perbaikan jalan dibagi menjadi dua tahap. Sisa sepanjang 150 meter akan dilanjutkan tahun depan." className={inputClass} />
                </Field>
                <Field label="Tautan dokumen musyawarah (tidak wajib)" hint="Awali alamat tautan dengan https://" error={link.trim() && !link.trim().startsWith("https://") ? "Tautan harus diawali https://." : null}>
                  <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" className={inputClass} />
                </Field>
                <Button type="submit" variant="primary" data-guide="alasan-simpan" disabled={!!busy || note.trim().length < MIN_REASON_NOTE_LENGTH || (link.trim() !== "" && !link.trim().startsWith("https://"))} className="sm:self-start">
                  {reason ? "Simpan perbaikan penjelasan" : "Simpan penjelasan"}
                </Button>
              </form>
            ) : !reason ? (
              <p className="mt-3 text-sm text-muted">Menunggu {ROLE_LABELS.PERANGKAT} menulis penjelasan perubahan untuk warga.</p>
            ) : null}
          </section>
        ) : null}

        {/* klarifikasi */}
        <section className="rounded-2xl border border-line bg-white p-4">
          <p className="flex items-center gap-2 font-bold"><MessageSquare className="size-4 text-sky" /> Tanya jawab warga</p>
          {clar.length === 0 ? <p className="mt-2 text-sm text-muted">Belum ada pertanyaan warga untuk kegiatan ini.</p> : null}
          <ol className="mt-3 flex flex-col gap-3">
            {clar.map((c) => (
              <li key={c.id} className="rounded-xl bg-cloud p-3 text-sm">
                <p><b>{ROLE_LABELS[c.askerRole]}:</b> {c.question}</p>
                <p className="mt-0.5 text-xs text-muted">{formatDateTime(c.createdAt)}</p>
                {c.answer ? (
                  <p className="mt-2 border-l-2 border-sky pl-3"><b>Perangkat Desa:</b> {c.answer}</p>
                ) : can("clarify.answer") ? (
                  <form className="mt-2 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void run("answer", () => mutate(() => apiSend("PATCH", `/api/clarifications/${c.id}`, { answer: (answers[c.id] ?? "").trim(), status: "ANSWERED" })), "Jawaban berhasil dikirim."); }}>
                    <input value={answers[c.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [c.id]: e.target.value })} placeholder="Tulis jawaban untuk warga…" className={inputClass} />
                    <Button type="submit" variant="dark" size="sm" disabled={!!busy || (answers[c.id] ?? "").trim().length < 10}>Jawab</Button>
                  </form>
                ) : (
                  <p className="mt-2 text-xs font-semibold text-warn">Menunggu jawaban perangkat desa</p>
                )}
              </li>
            ))}
          </ol>
          {can("clarify.ask") && (cycle.status === "DIFFED" || cycle.status === "PUBLISHED") ? (
            <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void run("ask", async () => { await mutate(() => apiSend("POST", `/api/diff/${row.id}/clarifications`, { question: question.trim() })); setQuestion(""); }, "Pertanyaan terkirim ke perangkat desa."); }}>
              <textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Tulis pertanyaan Anda, misalnya: Mengapa usulan ini dicoret? Apakah akan diajukan lagi tahun depan?" className={inputClass} />
              <Button type="submit" variant="sky" size="sm" disabled={!!busy || question.trim().length < 10} className="sm:self-start">Kirim pertanyaan</Button>
            </form>
          ) : null}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="flex items-center gap-2"><Unlink className="size-3.5" /> Kode segel catatan terakhir</span>
          <HashBadge hash={row.auditHash} />
        </div>
        <Link href={`/c/${id}/audit`} className="text-sm font-semibold text-sky-700 hover:underline">Lihat seluruh riwayat perubahan →</Link>
      </div>
    </Drawer>
  );
}
