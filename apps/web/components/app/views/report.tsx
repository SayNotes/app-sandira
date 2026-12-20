"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { ArrowUpRight, CheckCircle2, CircleAlert, Download, FileCheck2, Printer, ShieldAlert, ShieldCheck, Stamp, ZoomIn, ZoomOut } from "lucide-react";
import { DIFF_STATUS_LABELS, REASON_TAG_LABELS, ROLE_LABELS, type DiffStatus, type RegionType } from "@sandira/shared/enums";
import type { DiffRowViewDto, DiffSummaryDto, ReportVerificationOutcome } from "@sandira/shared";
import { apiDownload, apiGet, apiSend } from "@/lib/api/client";
import { useDiff } from "@/lib/api/hooks";
import type { ReportCreated, ReportVerify } from "@/lib/api/types";
import { useQuery } from "@tanstack/react-query";
import { DEMO_DATA_LABEL, isDemoRegion } from "@/lib/demo";
import { formatDate, formatDateTime, formatPct, formatRupiah, formatRupiahShort, formatSignedPct } from "@/lib/format";
import { Button, ButtonLink, Card, cx } from "@/components/ui";
import { LogoMark } from "@/components/brand";
import { useCycleCtx } from "../cycle-shell";
import { useGuide } from "../guide";
import { HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";
import { ReportGuide } from "./report-guide";

export const OUTCOME_COPY: Record<ReportVerificationOutcome, { title: string; desc: string; tone: string; icon: typeof ShieldCheck }> = {
  VALID_INTACT: {
    title: "Laporan asli dan belum berubah",
    desc: "Kode segel laporan cocok dan seluruh catatan musyawarah tetap utuh sejak Berita Acara ini diterbitkan.",
    tone: "bg-ok-50 text-ok ring-ok/25",
    icon: ShieldCheck,
  },
  VALID_OUTDATED: {
    title: "Laporan asli, tetapi ada catatan baru",
    desc: "Laporan ini asli saat diterbitkan, namun setelahnya ada pembaruan catatan (misalnya penjelasan perangkat desa diperbarui). Silakan cek versi terbaru.",
    tone: "bg-warn-50 text-warn ring-warn/25",
    icon: CircleAlert,
  },
  INVALID: {
    title: "Tidak cocok / perlu diwaspadai",
    desc: "Kode segel laporan tidak cocok dengan catatan resmi desa. Isi dokumen kemungkinan telah diubah.",
    tone: "bg-scarlet-50 text-scarlet-700 ring-scarlet/25",
    icon: ShieldAlert,
  },
};

export function ReportView() {
  const { id, cycle, role, can, isSandbox, refresh } = useCycleCtx();
  const { busy, run } = useAction();
  const guide = useGuide();
  const hasDiff = cycle.status === "DIFFED" || cycle.status === "PUBLISHED";
  const diffQ = useDiff(id, hasDiff);
  const latest = cycle.reports[0] ?? null;
  const verifyQ = useQuery({
    queryKey: ["cycle", id, "report-verify", latest?.id ?? "-"],
    queryFn: () => apiGet<ReportVerify>(`/api/reports/${latest!.id}/verify`),
    enabled: Boolean(latest),
  });
  const published = cycle.status === "PUBLISHED";
  const report = published && latest ? latest : null;
  const outcome = report ? (verifyQ.data?.outcome ?? null) : null;

  if (!hasDiff || !cycle.v1Hash || !cycle.v2Hash) {
    return (
      <>
        <PageHeader kicker="Berita Acara Resmi" title="Berita Acara belum siap disusun" />
        <div className="gutter py-8">
          <Notice tone="info" title="Tahap sebelumnya belum selesai.">
            Ikuti tahapan secara berurutan: warga memilih usulan, kunci hasil suara, unggah anggaran akhir desa, lalu lengkapi penjelasan perubahan.{" "}
            <Link href={`/c/${id}`} className="font-semibold underline">
              Kembali ke ringkasan
            </Link>
          </Notice>
        </div>
      </>
    );
  }

  const data = diffQ.data;
  const summary = data?.summary ?? null;
  const pending = summary?.pendingReview ?? 0;
  const missing = summary?.missingReason ?? 0;
  const OutcomeIcon = outcome ? OUTCOME_COPY[outcome].icon : ShieldCheck;

  const publish = () =>
    run(
      "publish",
      async () => {
        // Server mewajibkan minimal satu Berita Acara sebelum siklus dipublikasikan,
        // lalu laporan final dibuat ulang agar mencakup entri CYCLE_PUBLISHED.
        await apiSend<ReportCreated>("POST", `/api/cycles/${id}/reports`);
        await apiSend("POST", `/api/cycles/${id}/publish`);
        await apiSend<ReportCreated>("POST", `/api/cycles/${id}/reports`);
        await refresh();
      },
      "Berita Acara terbit. QR verifikasi aktif.",
    );

  const sheet: SheetData | null = data && summary
    ? {
        regionName: cycle.region.name,
        regionType: cycle.region.type,
        district: cycle.region.district,
        regency: cycle.region.regency,
        year: cycle.year,
        v1Hash: cycle.v1Hash,
        v2Hash: cycle.v2Hash,
        v2Revision: cycle.v2Revision,
        v1LockedAt: cycle.v1LockedAt,
        ballotCount: cycle.stats.ballotCount,
        summary,
        rows: data.rows,
        chainHeadHash: report?.chainHeadHash ?? null,
        report: report ? { id: report.id, number: report.reportNumber, hash: report.reportHash, generatedAt: report.generatedAt } : null,
      }
    : null;

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          kicker="Berita Acara Resmi"
          title={report ? `Berita Acara ${report.reportNumber}` : can("report.publish") ? "Terbitkan Berita Acara" : "Laporan resmi belum diterbitkan"}
          actions={
            report ? (
              <>
                <Button variant="dark" onClick={() => void run("pdf", () => apiDownload(`/api/reports/${report.id}/pdf`, `${report.reportNumber}.pdf`))}>
                  <Download className="size-4" /> Unduh PDF Resmi (QR)
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="size-4" /> Cetak
                </Button>
                <ButtonLink href={`/verifikasi/laporan/${report.id}`} variant="outline">
                  Cek keaslian laporan <ArrowUpRight className="size-4" />
                </ButtonLink>
              </>
            ) : null
          }
        />
      </div>

      <div className="gutter grid grid-cols-1 gap-6 py-6 xl:grid-cols-12 print:block print:p-0">
        <div className="flex flex-col gap-4 xl:sticky xl:top-[150px] xl:col-span-4 xl:self-start print:hidden">
          {report ? (
            <>
              <Card data-guide="berita-acara" className="p-6">
                <p className="flex items-center gap-2 font-bold">
                  <FileCheck2 className="size-4 text-sky" /> Diterbitkan {formatDateTime(report.generatedAt)}
                </p>
                <dl className="mt-4 flex flex-col gap-3 text-sm">
                  <Row label="Nomor dokumen">{report.reportNumber}</Row>
                  <Row label="Kode segel laporan">
                    <HashBadge hash={report.reportHash} />
                  </Row>
                  <Row label="Segel hasil suara warga">
                    <HashBadge hash={cycle.v1Hash} />
                  </Row>
                  <Row label={`Segel anggaran akhir (ke-${report.v2Revision})`}>
                    <HashBadge hash={cycle.v2Hash} />
                  </Row>
                </dl>
              </Card>
              {outcome ? (
                <div className={cx("flex items-start gap-3 rounded-2xl p-4 ring-1", OUTCOME_COPY[outcome].tone)}>
                  <OutcomeIcon className="mt-0.5 size-5 shrink-0" />
                  <div>
                    <p className="font-bold">{OUTCOME_COPY[outcome].title}</p>
                    <p className="mt-0.5 text-sm opacity-85">{OUTCOME_COPY[outcome].desc}</p>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <Card data-guide="syarat" className="p-6">
                <p className="font-bold">Syarat penerbitan</p>
                <ul className="mt-4 flex flex-col gap-3 text-sm">
                  {[
                    { ok: cycle.status === "DIFFED", text: "Usulan warga dan anggaran akhir sudah dibandingkan", warn: false },
                    { ok: pending === 0, text: "Semua kegiatan yang namanya mirip sudah diperiksa BPD", warn: false },
                    { ok: missing === 0, text: "Kegiatan yang dicoret, berubah biaya, atau tambahan baru sudah diberi penjelasan", warn: true },
                  ].map((c) => (
                    <li key={c.text} className="flex items-start gap-2.5">
                      {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" /> : <CircleAlert className={cx("mt-0.5 size-4 shrink-0", c.warn ? "text-warn" : "text-scarlet")} />}
                      <span className={cx(!c.ok && "font-semibold")}>
                        {c.text}
                        {!c.ok && c.warn ? <span className="block text-xs font-normal text-muted">Tetap boleh diterbitkan, tetapi kegiatan tanpa penjelasan akan tercetak “Belum ada penjelasan” di Berita Acara.</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
                {pending + missing > 0 ? (
                  <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 text-sm">
                    {pending > 0 ? (
                      <Link href={`/c/${id}/diff?status=PENDING`} className="font-semibold text-sky-700 hover:underline">
                        {pending} kegiatan menunggu pemeriksaan BPD&nbsp;→
                      </Link>
                    ) : null}
                    {missing > 0 ? (
                      <Link href={`/c/${id}/diff?status=NEEDS_REASON`} className="font-semibold text-sky-700 hover:underline">
                        {missing} perubahan belum diberi penjelasan&nbsp;→
                      </Link>
                    ) : null}
                  </div>
                ) : null}
              </Card>
              {!can("report.publish") && role !== "WARGA" && role !== "PUBLIK" ? <RoleGate role={role} capability="report.publish" what="Menerbitkan Berita Acara" isSandbox={isSandbox} cycleId={id} /> : null}
              {can("report.publish") ? (
                <Button variant="primary" size="lg" data-guide="terbitkan" disabled={pending > 0 || cycle.status !== "DIFFED" || !!busy} onClick={() => void publish()}>
                  <Stamp className="size-4" /> {busy === "publish" ? "Menerbitkan…" : "Terbitkan Berita Acara"}
                </Button>
              ) : null}
            </>
          )}
        </div>

        {isSandbox && summary && role === "AUDITOR" ? (
          <ReportGuide key={guide.run} pending={pending} missing={missing} published={Boolean(report)} publishing={busy === "publish"} />
        ) : null}

        <div className="xl:col-span-8 print:block">
          <SheetFrame>{sheet ? <ReportSheet data={sheet} /> : <div className="mx-auto h-[297mm] w-[210mm] animate-pulse bg-white/60" />}</SheetFrame>
        </div>
      </div>
    </>
  );
}

/** Lembar A4 dikecilkan agar muat di layar HP; bisa diperbesar untuk dibaca. Saat dicetak selalu ukuran asli. */
function SheetFrame({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [large, setLarge] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const pad = parseFloat(getComputedStyle(el).paddingLeft) * 2;
      setFit(Math.min(1, (el.clientWidth - pad) / SHEET_WIDTH_PX));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const style = { "--sheet-zoom": large ? 1 : fit } as React.CSSProperties;
  return (
    <div className="flex flex-col gap-3 print:block">
      {fit < 0.95 ? (
        <div className="flex items-center justify-between gap-3 print:hidden">
          <p className="text-sm font-semibold">Pratinjau lembar</p>
          <Button variant="outline" size="sm" onClick={() => setLarge((v) => !v)}>
            {large ? <ZoomOut className="size-4" /> : <ZoomIn className="size-4" />} {large ? "Tampilkan utuh" : "Perbesar"}
          </Button>
        </div>
      ) : null}
      <div ref={ref} className="overflow-x-auto rounded-[var(--radius-card)] bg-[#e9eef4] p-3 md:p-8 print:overflow-visible print:rounded-none print:bg-transparent print:p-0">
        <div style={style} className="[zoom:var(--sheet-zoom)] print:[zoom:1]">
          {children}
        </div>
      </div>
    </div>
  );
}

/** 210 mm pada 96 dpi. */
const SHEET_WIDTH_PX = 794;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

const STATUS_ORDER: DiffStatus[] = ["DROPPED", "MODIFIED", "INJECTED", "MATCHED", "OUT_OF_SCOPE"];

export interface SheetData {
  regionName: string;
  regionType: RegionType;
  district: string | null;
  regency: string | null;
  year: number;
  v1Hash: string;
  v2Hash: string;
  v2Revision: number;
  v1LockedAt: string | null;
  ballotCount: number;
  summary: DiffSummaryDto;
  rows: DiffRowViewDto[];
  chainHeadHash: string | null;
  report: { id: string; number: string; hash: string; generatedAt: string } | null;
}

/** Ubah payload Berita Acara dari server menjadi data lembar cetak. */
export function sheetFromReport(v: ReportVerify): SheetData | null {
  const r = v.report;
  if (!r) return null;
  return {
    regionName: r.payload.regionName,
    regionType: r.payload.regionType,
    district: r.payload.district,
    regency: r.payload.regency,
    year: r.payload.year,
    v1Hash: r.payload.v1Hash,
    v2Hash: r.payload.v2Hash,
    v2Revision: r.payload.v2Revision,
    v1LockedAt: r.payload.v1LockedAt,
    ballotCount: r.payload.ballotCount,
    summary: r.payload.diffSummary,
    rows: r.payload.rows as DiffRowViewDto[],
    chainHeadHash: r.chainHeadHash,
    report: { id: r.id, number: r.reportNumber, hash: r.reportHash, generatedAt: r.generatedAt },
  };
}

export function ReportSheet({ data }: { data: SheetData }) {
  const { report, summary } = data;
  const [qr, setQr] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!report) return;
    const link = `${window.location.origin}/verifikasi/laporan/${report.id}`;
    setUrl(link);
    void QRCode.toDataURL(link, { margin: 0, width: 240, errorCorrectionLevel: "M", color: { dark: "#0b1f33", light: "#ffffff" } }).then(setQr);
  }, [report]);

  const rows = data.rows
    .filter((r) => r.status !== "OUT_OF_SCOPE")
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || (a.v1?.rank ?? 99) - (b.v1?.rank ?? 99));
  const outOfScope = data.rows.filter((r) => r.status === "OUT_OF_SCOPE");
  const outTotal = outOfScope.reduce((s, r) => s + (r.v2?.budget ?? 0), 0);

  return (
    <article className="print-sheet relative mx-auto w-[210mm] min-w-[210mm] bg-white px-[16mm] py-[14mm] text-[10.5px] leading-[1.5] text-ink shadow-lift">
      {!report ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden>
          <span className="-rotate-[28deg] text-[120px] font-extrabold tracking-[0.2em] text-scarlet/10">DRAF</span>
        </div>
      ) : null}

      <header className="flex items-start justify-between gap-6 border-b-2 border-ink pb-4">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] uppercase">
            <LogoMark /> Sandira · Sanding &amp; Suara
          </p>
          <p className="mt-1 text-[10px] text-muted">
            {[data.regionName, data.district, data.regency].filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="text-right">
          {isDemoRegion(data.regionName, data.district) ? <p className="rounded bg-sky-50 px-2 py-0.5 text-[9px] font-bold tracking-wider text-sky-800 uppercase">{DEMO_DATA_LABEL}</p> : null}
          <p className="mt-1 font-mono text-[10px] text-muted">{report?.number ?? "BELUM DITERBITKAN"}</p>
        </div>
      </header>

      <h2 className="mt-5 text-center text-[15px] font-extrabold tracking-[0.04em] uppercase">Berita Acara Kesesuaian Anggaran Desa dengan Usulan Warga</h2>
      <p className="text-center text-[11px] text-muted">Tahun Anggaran {data.year}</p>

      <p className="mt-4 text-justify">
        Pada {formatDate(report?.generatedAt ?? new Date().toISOString())}, aplikasi Sandira membandingkan <b>Hasil Suara Warga</b> (pilihan{" "}
        {data.ballotCount} keluarga yang dikunci pada {formatDate(data.v1LockedAt)}) dengan <b>{data.regionType === "DESA" ? "Anggaran Akhir Desa (APBDes)" : "Anggaran Akhir Kelurahan"}</b> (versi ke-{data.v2Revision}). Ringkasan hasilnya adalah sebagai berikut.
      </p>

      <section className="mt-4 grid grid-cols-4 gap-2">
        <div className="col-span-2 rounded-lg bg-ink p-3 text-white">
          <p className="text-[9px] font-semibold tracking-wider text-white/60 uppercase">Kesesuaian dengan Usulan Warga</p>
          <p className="num text-[26px] leading-tight font-extrabold">{formatPct(summary.alignmentScore)}</p>
          <p className="text-[9px] text-white/60">berbobot suara, dari {summary.topCount} usulan utama pilihan warga</p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-[9px] font-semibold tracking-wider text-muted uppercase">Kegiatan baru</p>
          <p className="num text-[17px] font-extrabold text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
          <p className="text-[9px] text-muted">{summary.counts.INJECTED} kegiatan</p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-[9px] font-semibold tracking-wider text-muted uppercase">Ringkasan keputusan</p>
          <p className="num text-[10px] leading-snug">
            Disetujui {summary.counts.MATCHED} · Berubah {summary.counts.MODIFIED}
            <br />
            Dicoret {summary.counts.DROPPED} · Baru {summary.counts.INJECTED}
          </p>
        </div>
      </section>

      <table className="mt-4 w-full border-collapse text-left text-[9.5px]">
        <thead>
          <tr className="border-y border-ink/70 text-[8.5px] font-bold tracking-wider uppercase">
            <th className="py-1.5 pr-2">No</th>
            <th className="py-1.5 pr-2">Usulan Warga</th>
            <th className="py-1.5 pr-2">Anggaran Akhir Desa</th>
            <th className="py-1.5 pr-2">Keputusan</th>
            <th className="py-1.5 pr-2 text-right">Selisih</th>
            <th className="py-1.5">Penjelasan Perangkat Desa</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const a = r.v1;
            const b = r.v2;
            const reason = r.reason;
            return (
              <tr key={r.id} className="break-inside-avoid border-b border-line align-top">
                <td className="num py-1.5 pr-2 text-muted">{i + 1}</td>
                <td className="py-1.5 pr-2">{a ? <>#{a.rank} {a.title} <span className="num text-muted">({formatRupiahShort(a.budget)})</span></> : <span className="text-muted">—</span>}</td>
                <td className="py-1.5 pr-2">{b ? <>{b.title} <span className="num text-muted">({formatRupiahShort(b.budget)})</span></> : <span className="text-muted">—</span>}</td>
                <td className={cx("py-1.5 pr-2 font-semibold whitespace-nowrap", r.status === "DROPPED" && "text-scarlet-700", r.status === "INJECTED" && "text-inject", r.status === "MODIFIED" && "text-warn")}>
                  {DIFF_STATUS_LABELS[r.status]}
                </td>
                <td className="num py-1.5 pr-2 text-right whitespace-nowrap">{r.deltaPct !== null && r.deltaPct !== 0 ? formatSignedPct(r.deltaPct) : "—"}</td>
                <td className="py-1.5">{reason ? <><b>{REASON_TAG_LABELS[reason.tag]}.</b> {reason.note.length > 110 ? `${reason.note.slice(0, 110)}…` : reason.note}</> : r.status === "MATCHED" ? <span className="text-muted">—</span> : <span className="font-semibold text-scarlet-700">Belum ada penjelasan</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {outOfScope.length > 0 ? (
        <p className="mt-2 text-[9px] text-muted">
          Catatan: {outOfScope.length} kegiatan rutin/operasional desa senilai {formatRupiah(outTotal)} tidak dibandingkan dengan usulan warga.
        </p>
      ) : null}

      <section className="mt-5 grid break-inside-avoid grid-cols-[1fr_auto] gap-5 rounded-lg border border-line p-3">
        <div className="min-w-0">
          <p className="text-[9px] font-bold tracking-wider uppercase">Kode Segel Keaslian Dokumen</p>
          <dl className="mt-1.5 grid grid-cols-[7.5rem_1fr] gap-x-2 gap-y-0.5 font-mono text-[8.5px] break-all">
            <dt className="font-sans text-muted">Hasil Suara Warga</dt>
            <dd>{data.v1Hash}</dd>
            <dt className="font-sans text-muted">Anggaran ke-{data.v2Revision}</dt>
            <dd>{data.v2Hash}</dd>
            <dt className="font-sans text-muted">Catatan Terakhir</dt>
            <dd>{data.chainHeadHash ?? "dicatat saat diterbitkan"}</dd>
            <dt className="font-sans text-muted">Berita Acara</dt>
            <dd className="font-bold">{report?.hash ?? "dihitung saat diterbitkan"}</dd>
          </dl>
          <p className="mt-2 text-[9px] text-muted">
            Cara cek keaslian: pindai kode QR di samping menggunakan kamera HP atau buka {url ? <span className="font-mono text-ink">{url.replace(/^https?:\/\//, "")}</span> : "halaman cek keaslian Sandira"} lalu pastikan kode segelnya sama.
          </p>
        </div>
        <div className="flex size-[30mm] items-center justify-center rounded-md border border-line bg-white p-1.5">
          {qr ? <img src={qr} alt={`QR verifikasi ${report?.number}`} className="size-full" /> : <span className="text-center text-[8px] text-muted">QR muncul setelah terbit</span>}
        </div>
      </section>

      {/* Tanda tangan tidak boleh terbelah dua halaman. Jaraknya padding, bukan margin, supaya tetap ada di awal halaman baru. */}
      <div className="break-inside-avoid pt-6 print:pt-[14mm]">
        <section className="grid grid-cols-3 gap-6 text-center text-[9.5px]">
          {(["ADMIN", "AUDITOR", "PERANGKAT"] as const).map((r) => (
            <div key={r}>
              <p className="text-muted">{r === "AUDITOR" ? "Mengetahui," : r === "ADMIN" ? "Diterbitkan oleh," : "Disusun oleh,"}</p>
              <p className="font-semibold">{ROLE_LABELS[r]}</p>
              <div className="mx-auto mt-10 w-4/5 border-b border-ink/60" />
              <p className="mt-1 text-muted">nama &amp; tanda tangan</p>
            </div>
          ))}
        </section>

        <footer className="mt-6 flex justify-between border-t border-line pt-2 text-[8.5px] text-muted">
          <span>Dihasilkan otomatis oleh Sandira{report ? ` · ${formatDateTime(report.generatedAt)}` : ""}</span>
          <span>Usulan warga bersumber dari Musrenbang {data.year}</span>
        </footer>
      </div>
    </article>
  );
}
