"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowUpRight, CheckCircle2, CircleAlert, FileCheck2, Printer, ShieldAlert, ShieldCheck, Stamp } from "lucide-react";
import { DIFF_STATUS_LABELS, REASON_TAG_LABELS, ROLE_LABELS, type DiffStatus } from "@sandira/shared/enums";
import type { ReportVerificationOutcome } from "@sandira/shared";
import { demo } from "@/lib/demo/store";
import { can, diffSummary, latestReason, publishBlockers, verifyReport } from "@/lib/demo/logic";
import type { DemoCycle } from "@/lib/demo/types";
import { formatDate, formatDateTime, formatPct, formatRupiah, formatRupiahShort, formatSignedPct } from "@/lib/format";
import { Button, ButtonLink, Card, cx } from "@/components/ui";
import { IndonesiaFlag } from "@/components/site-menu";
import { useCycleCtx } from "../cycle-shell";
import { HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";

export const OUTCOME_COPY: Record<ReportVerificationOutcome, { title: string; desc: string; tone: string; icon: typeof ShieldCheck }> = {
  VALID_INTACT: {
    title: "Asli dan utuh",
    desc: "Hash laporan cocok dan jejak audit tidak berubah sejak Berita Acara diterbitkan.",
    tone: "bg-ok-50 text-ok ring-ok/25",
    icon: ShieldCheck,
  },
  VALID_OUTDATED: {
    title: "Asli, tetapi ada catatan baru",
    desc: "Laporan ini asli. Setelah terbit ada entri audit baru (misalnya alasan yang diperbarui), jadi cek versi terkini.",
    tone: "bg-warn-50 text-warn ring-warn/25",
    icon: CircleAlert,
  },
  INVALID: {
    title: "Tidak valid",
    desc: "Hash laporan atau jejak audit tidak cocok. Isi dokumen mungkin telah diubah.",
    tone: "bg-scarlet-50 text-scarlet-700 ring-scarlet/25",
    icon: ShieldAlert,
  },
};

const BLOCKER_LINK: Array<[RegExp, string]> = [
  [/Auditor/, "?status=PENDING"],
  [/alasan resmi/, "?status=NEEDS_REASON"],
];

export function ReportView() {
  const { cycle, role } = useCycleCtx();
  const { busy, run } = useAction();
  const [outcome, setOutcome] = useState<ReportVerificationOutcome | null>(null);
  const blockers = publishBlockers(cycle);
  const report = cycle.report;

  useEffect(() => {
    let alive = true;
    if (cycle.report) void verifyReport(cycle).then((o) => alive && setOutcome(o));
    return () => {
      alive = false;
    };
  }, [cycle]);

  if (!cycle.v1 || !cycle.v2 || cycle.diff.length === 0) {
    return (
      <>
        <PageHeader kicker="Berita Acara" title="Berita Acara belum bisa disusun" desc="Berita Acara disusun setelah Commit V1 dikunci dan APBDes final dibandingkan." />
        <div className="gutter py-8">
          <Notice tone="info" title="Tahap ini belum tercapai.">
            Ikuti alur: voting, kunci Commit V1, unggah APBDes final, lalu lengkapi alasan.{" "}
            <Link href={`/c/${cycle.id}`} className="font-semibold underline">
              Kembali ke ringkasan
            </Link>
          </Notice>
        </div>
      </>
    );
  }

  const OutcomeIcon = outcome ? OUTCOME_COPY[outcome].icon : ShieldCheck;

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          kicker={<><span>Berita Acara</span><span className="rounded bg-cloud px-1.5 font-mono text-[10px] text-muted">F-18</span></>}
          title={report ? `Berita Acara ${report.id}` : "Terbitkan Berita Acara"}
          desc="Dokumen ringkas untuk warga dan BPD: skor kepatuhan, daftar perubahan beserta alasannya, hash Commit V1/V2, dan QR untuk memeriksa keasliannya."
          actions={
            report ? (
              <>
                <Button variant="dark" onClick={() => window.print()}>
                  <Printer className="size-4" /> Cetak / simpan PDF
                </Button>
                <ButtonLink href={`/verifikasi/laporan/${report.id}`} variant="outline">
                  Halaman verifikasi <ArrowUpRight className="size-4" />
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
              <Card className="p-6">
                <p className="flex items-center gap-2 font-bold">
                  <FileCheck2 className="size-4 text-sky" /> Terbit {formatDateTime(report.generatedAt)}
                </p>
                <dl className="mt-4 flex flex-col gap-3 text-sm">
                  <Row label="Nomor">{report.id}</Row>
                  <Row label="Hash laporan">
                    <HashBadge hash={report.hash} />
                  </Row>
                  <Row label="Commit V1">
                    <HashBadge hash={report.v1Hash} />
                  </Row>
                  <Row label={`Commit V2 rev ${report.revision}`}>
                    <HashBadge hash={report.v2Hash} />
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
              <Card className="p-6">
                <p className="font-bold">Syarat terbit</p>
                <ul className="mt-4 flex flex-col gap-3 text-sm">
                  {[
                    { ok: cycle.status === "DIFFED", text: "V1 dan V2 sudah dibandingkan" },
                    { ok: !blockers.some((b) => /Auditor/.test(b)), text: "Semua pasangan ragu sudah dikonfirmasi Auditor" },
                    { ok: !blockers.some((b) => /alasan resmi/.test(b)), text: "Semua baris Dicoret, Berubah Pagu, dan Sisipan punya alasan resmi" },
                  ].map((c) => (
                    <li key={c.text} className="flex items-start gap-2.5">
                      {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-scarlet" />}
                      <span className={cx(!c.ok && "font-semibold")}>{c.text}</span>
                    </li>
                  ))}
                </ul>
                {blockers.length > 0 ? (
                  <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 text-sm">
                    {blockers.map((b) => {
                      const link = BLOCKER_LINK.find(([re]) => re.test(b))?.[1];
                      return link ? (
                        <Link key={b} href={`/c/${cycle.id}/diff${link}`} className="font-semibold text-sky-700 hover:underline">
                          {b} →
                        </Link>
                      ) : (
                        <p key={b} className="text-muted">
                          {b}
                        </p>
                      );
                    })}
                  </div>
                ) : null}
              </Card>
              <RoleGate role={role} capability="publish" what="Menerbitkan Berita Acara" />
              {can(role, "publish") ? (
                <Button
                  variant="primary"
                  size="lg"
                  disabled={blockers.length > 0 || !!busy}
                  onClick={() => run("publish", () => demo.publishReport(cycle.id), "Berita Acara terbit. QR verifikasi aktif.")}
                >
                  <Stamp className="size-4" /> Terbitkan Berita Acara
                </Button>
              ) : null}
            </>
          )}
          <p className="text-xs leading-relaxed text-muted">
            Sandbox: data dan verifikasi disimpan di browser ini. Setelah backend Fase 3 aktif, QR bisa dipindai dari perangkat mana pun.
          </p>
        </div>

        <div className="xl:col-span-8 print:block">
          <div className="overflow-x-auto rounded-[var(--radius-card)] bg-[#e9eef4] p-4 md:p-8 print:overflow-visible print:rounded-none print:bg-transparent print:p-0">
            <ReportSheet cycle={cycle} />
          </div>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

const STATUS_ORDER: DiffStatus[] = ["DROPPED", "MODIFIED", "INJECTED", "MATCHED", "OUT_OF_SCOPE"];

export function ReportSheet({ cycle }: { cycle: DemoCycle }) {
  const report = cycle.report;
  const summary = report?.summary ?? diffSummary(cycle)!;
  const [qr, setQr] = useState<string | null>(null);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!report) return;
    const link = `${window.location.origin}/verifikasi/laporan/${report.id}`;
    setUrl(link);
    void QRCode.toDataURL(link, { margin: 0, width: 240, errorCorrectionLevel: "M", color: { dark: "#0b1f33", light: "#ffffff" } }).then(setQr);
  }, [report]);

  const v1 = new Map(cycle.proposals.map((p) => [p.id, p]));
  const v2 = new Map((cycle.v2?.items ?? []).map((i) => [i.id, i]));
  const rows = [...cycle.diff]
    .filter((r) => r.diffStatus !== "OUT_OF_SCOPE")
    .sort((a, b) => STATUS_ORDER.indexOf(a.diffStatus) - STATUS_ORDER.indexOf(b.diffStatus) || (v1.get(a.v1Id ?? "")?.rankOrder ?? 99) - (v1.get(b.v1Id ?? "")?.rankOrder ?? 99));
  const outOfScope = cycle.diff.filter((r) => r.diffStatus === "OUT_OF_SCOPE");
  const outTotal = outOfScope.reduce((s, r) => s + (r.budgetV2 ?? 0), 0);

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
            <IndonesiaFlag /> Sandira · Sanding &amp; Suara
          </p>
          <p className="mt-1 text-[10px] text-muted">
            {cycle.region.name}, {cycle.region.district}, {cycle.region.regency}
          </p>
        </div>
        <div className="text-right">
          <p className="rounded bg-sky-50 px-2 py-0.5 text-[9px] font-bold tracking-wider text-sky-800 uppercase">Sandbox · data simulasi</p>
          <p className="mt-1 font-mono text-[10px] text-muted">{report?.id ?? "BELUM DITERBITKAN"}</p>
        </div>
      </header>

      <h2 className="mt-5 text-center text-[15px] font-extrabold tracking-[0.04em] uppercase">Berita Acara Kesesuaian APBDes dengan Aspirasi Warga</h2>
      <p className="text-center text-[11px] text-muted">Tahun Anggaran {cycle.year}</p>

      <p className="mt-4 text-justify">
        Pada {formatDate(report?.generatedAt ?? new Date().toISOString())}, sistem Sandira membandingkan <b>Commit V1</b> (hasil voting kuadratik{" "}
        {cycle.v1?.ballotCount ?? 0} kepala keluarga yang dikunci pada {formatDate(cycle.v1!.lockedAt)}) dengan <b>APBDes final</b> (Commit V2 revisi{" "}
        {cycle.v2!.revision}, berkas {cycle.v2!.fileName}). Hasilnya sebagai berikut.
      </p>

      <section className="mt-4 grid grid-cols-4 gap-2">
        <div className="col-span-2 rounded-lg bg-ink p-3 text-white">
          <p className="text-[9px] font-semibold tracking-wider text-white/60 uppercase">Skor Kepatuhan Aspirasi</p>
          <p className="num text-[26px] leading-tight font-extrabold">{formatPct(summary.alignmentScore)}</p>
          <p className="text-[9px] text-white/60">dari {summary.topCount} usulan teratas Commit V1</p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-[9px] font-semibold tracking-wider text-muted uppercase">Proyek sisipan</p>
          <p className="num text-[17px] font-extrabold text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
          <p className="text-[9px] text-muted">{summary.counts.INJECTED} kegiatan</p>
        </div>
        <div className="rounded-lg border border-line p-3">
          <p className="text-[9px] font-semibold tracking-wider text-muted uppercase">Rincian status</p>
          <p className="num text-[10px] leading-snug">
            Terealisasi {summary.counts.MATCHED} · Berubah {summary.counts.MODIFIED}
            <br />
            Dicoret {summary.counts.DROPPED} · Sisipan {summary.counts.INJECTED}
          </p>
        </div>
      </section>

      <table className="mt-4 w-full border-collapse text-left text-[9.5px]">
        <thead>
          <tr className="border-y border-ink/70 text-[8.5px] font-bold tracking-wider uppercase">
            <th className="py-1.5 pr-2">No</th>
            <th className="py-1.5 pr-2">Usulan warga (V1)</th>
            <th className="py-1.5 pr-2">APBDes final (V2)</th>
            <th className="py-1.5 pr-2">Status</th>
            <th className="py-1.5 pr-2 text-right">Selisih</th>
            <th className="py-1.5">Alasan resmi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const a = r.v1Id ? v1.get(r.v1Id) : null;
            const b = r.v2Id ? v2.get(r.v2Id) : null;
            const reason = latestReason(r);
            return (
              <tr key={r.id} className="border-b border-line align-top">
                <td className="num py-1.5 pr-2 text-muted">{i + 1}</td>
                <td className="py-1.5 pr-2">{a ? <>#{a.rankOrder} {a.title} <span className="num text-muted">({formatRupiahShort(a.estBudget)})</span></> : <span className="text-muted">—</span>}</td>
                <td className="py-1.5 pr-2">{b ? <>{b.title} <span className="num text-muted">({formatRupiahShort(b.finalBudget)})</span></> : <span className="text-muted">—</span>}</td>
                <td className={cx("py-1.5 pr-2 font-semibold whitespace-nowrap", r.diffStatus === "DROPPED" && "text-scarlet-700", r.diffStatus === "INJECTED" && "text-inject", r.diffStatus === "MODIFIED" && "text-warn")}>
                  {DIFF_STATUS_LABELS[r.diffStatus]}
                </td>
                <td className="num py-1.5 pr-2 text-right whitespace-nowrap">{r.deltaPct !== null && r.deltaPct !== 0 ? formatSignedPct(r.deltaPct) : "—"}</td>
                <td className="py-1.5">{reason ? <><b>{REASON_TAG_LABELS[reason.tag]}.</b> {reason.note.length > 110 ? `${reason.note.slice(0, 110)}…` : reason.note}</> : r.diffStatus === "MATCHED" ? <span className="text-muted">—</span> : <span className="font-semibold text-scarlet-700">Belum ada alasan</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {outOfScope.length > 0 ? (
        <p className="mt-2 text-[9px] text-muted">
          Tidak dibandingkan: {outOfScope.length} kegiatan rutin/wajib (Di Luar Cakupan) senilai {formatRupiah(outTotal)}.
        </p>
      ) : null}

      <section className="mt-5 grid grid-cols-[1fr_auto] gap-5 rounded-lg border border-line p-3">
        <div className="min-w-0">
          <p className="text-[9px] font-bold tracking-wider uppercase">Sidik jari digital (SHA-256)</p>
          <dl className="mt-1.5 grid grid-cols-[6.5rem_1fr] gap-x-2 gap-y-0.5 font-mono text-[8.5px] break-all">
            <dt className="font-sans text-muted">Commit V1</dt>
            <dd>{cycle.v1!.hash}</dd>
            <dt className="font-sans text-muted">Commit V2 rev {cycle.v2!.revision}</dt>
            <dd>{cycle.v2!.hash}</dd>
            <dt className="font-sans text-muted">Kepala jejak audit</dt>
            <dd>{report?.chainHeadHash ?? cycle.audit[cycle.audit.length - 1]?.hash}</dd>
            <dt className="font-sans text-muted">Berita Acara</dt>
            <dd className="font-bold">{report?.hash ?? "dihitung saat diterbitkan"}</dd>
          </dl>
          <p className="mt-2 text-[9px] text-muted">
            Periksa keaslian: pindai QR atau buka {url ? <span className="font-mono text-ink">{url.replace(/^https?:\/\//, "")}</span> : "halaman verifikasi Sandira"} lalu cocokkan hash di atas.
          </p>
        </div>
        <div className="flex size-[30mm] items-center justify-center rounded-md border border-line bg-white p-1.5">
          {qr ? <img src={qr} alt={`QR verifikasi ${report?.id}`} className="size-full" /> : <span className="text-center text-[8px] text-muted">QR muncul setelah terbit</span>}
        </div>
      </section>

      <section className="mt-6 grid grid-cols-3 gap-6 text-center text-[9.5px]">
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
        <span>Usulan warga bersumber dari Musrenbang {cycle.year}</span>
      </footer>
    </article>
  );
}
