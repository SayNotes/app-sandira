"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, FileSearch, ScanLine, SearchX } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { AuditChainEntryInput, ReportVerificationOutcome } from "@sandira/shared";
import { reportHashInput } from "@sandira/engine/canonical";
import { apiGet } from "@/lib/api/client";
import { useRegions } from "@/lib/api/hooks";
import type { AuditPage, ReportVerify } from "@/lib/api/types";
import { verifyChain, type ChainVerification } from "@/lib/chain";
import { sha256Hex } from "@/lib/crypto";
import { DESA_PHOTOS } from "@/lib/media";
import { isDemoRegion } from "@/lib/demo";
import { formatDateTime, formatPct, formatRupiahShort } from "@/lib/format";
import { DemoLabel, DemoStrip } from "@/components/demo-label";
import { ButtonLink, Card, inputLargeClass, cx } from "@/components/ui";
import { HashBadge } from "@/components/app/kit";
import { OUTCOME_COPY } from "@/components/app/views/report";

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Terima ID laporan, atau tautan QR lengkap (…/verifikasi/laporan/<id>?h=…). */
function parseQuery(query: string): { id: string; h: string | null } | null {
  const q = query.trim();
  const id = q.match(UUID_RE)?.[0];
  if (!id) return null;
  const h = q.match(/[?&]h=([0-9a-f]{4,64})/i)?.[1] ?? null;
  return { id: id.toLowerCase(), h };
}

export function VerifyIndexView() {
  const router = useRouter();
  const regions = useRegions();
  const [query, setQuery] = useState("");
  const [notFound, setNotFound] = useState(false);
  const published = (regions.data?.cycles ?? []).filter((c) => c.status === "PUBLISHED");
  const example = published.find((c) => c.latestReportId && isDemoRegion(c.regionName, c.district));

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <Image src={DESA_PHOTOS.arsipCatatan} alt="" fill preload sizes="100vw" className="-z-10 object-cover object-center opacity-50" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b1f33_15%,rgb(11_31_51/0.55)_65%,rgb(11_31_51/0.25))]" />
        <div className="gutter grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-sky-300 uppercase">
              <ScanLine className="size-4" /> Cek Keaslian Berita Acara
            </p>
            <h1 className="mt-4 text-[clamp(2.5rem,6vw,5.25rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
              Asli atau
              <br />
              sudah diubah?
            </h1>
          </div>
          <form
            className="flex flex-col gap-3 rounded-[var(--radius-card)] bg-white p-5 text-ink shadow-lift lg:col-span-5"
            onSubmit={(e) => {
              e.preventDefault();
              const hit = parseQuery(query);
              if (hit) router.push(`/verifikasi/laporan/${hit.id}${hit.h ? `?h=${hit.h}` : ""}`);
              else setNotFound(true);
            }}
          >
            <label htmlFor="ba-query" className="text-sm font-bold">
              Tautan dari kode QR atau nomor laporan
            </label>
            <input
              id="ba-query"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setNotFound(false);
              }}
              placeholder="Tempel di sini…"
              className={cx(inputLargeClass, "font-mono tracking-wide")}
            />
            {notFound ? <p className="text-sm font-medium text-scarlet-700">Alamat atau kode belum dikenali. Pindai langsung kode QR pada Berita Acara atau tempel tautan lengkapnya di sini.</p> : null}
            <button type="submit" disabled={!query.trim()} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-scarlet px-6 text-sm font-semibold text-white transition hover:bg-scarlet-600 disabled:opacity-50">
              Cek keaslian sekarang <ArrowRight className="size-4" />
            </button>
            {/* Tempatnya disediakan sejak awal, supaya formulir tidak melompat saat daftar desa selesai dimuat. */}
            <ButtonLink
              href={example ? `/verifikasi/laporan/${example.latestReportId}` : "/sandbox"}
              variant="outline"
              className={cx("text-sm", regions.isPending && "invisible")}
            >
              {example ? "Coba pakai contoh laporan" : "Buat contoh lewat simulasi"}
            </ButtonLink>
          </form>
        </div>
      </section>

      <section className="gutter grid gap-4 py-12 md:grid-cols-3">
        {(Object.keys(OUTCOME_COPY) as ReportVerificationOutcome[]).map((k) => {
          const o = OUTCOME_COPY[k];
          const Icon = o.icon;
          return (
            <div key={k} className={cx("flex flex-col gap-3 rounded-[var(--radius-card)] p-6 ring-1", o.tone)}>
              <Icon className="size-7" />
              <p className="text-lg font-bold">{o.title}</p>
              <p className="text-sm leading-relaxed opacity-85">{o.desc}</p>
            </div>
          );
        })}
      </section>

      <section className="gutter pb-16">
        <h2 className="text-lg font-bold">Berita Acara desa yang sudah terbit</h2>
        {regions.isPending ? (
          <div key="memuat" className="mt-4 h-24 animate-pulse rounded-2xl bg-line/50" />
        ) : published.length === 0 ? (
          <Card className="mt-4 flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Belum ada desa yang menerbitkan Berita Acara resmi saat ini. Anda bisa mencoba membuat dan mengecek Berita Acara melalui mode simulasi.</p>
            <ButtonLink href="/sandbox" variant="dark" size="sm">
              Buka simulasi
            </ButtonLink>
          </Card>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {published.map((c) => {
              const demo = isDemoRegion(c.regionName, c.district);
              return (
                <div key={c.id} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-white p-5">
                  <p className="font-semibold">
                    {c.regionName} · {c.year}
                  </p>
                  <p className="text-xs text-muted">Kesesuaian usulan warga {c.alignmentScore !== null ? formatPct(c.alignmentScore) : "—"}</p>
                  {demo ? <DemoLabel className="text-xs text-ink-soft" /> : null}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {c.latestReportId ? (
                      <ButtonLink href={`/verifikasi/laporan/${c.latestReportId}`} variant="dark" size="sm">
                        {demo ? "Coba cek contoh ini" : "Cek keaslian"}
                      </ButtonLink>
                    ) : null}
                    <Link href={`/c/${c.id}/laporan`} className="inline-flex min-h-10 items-center text-sm font-semibold text-sky-700 hover:underline">
                      Lihat Berita Acara
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

export function VerifyReportView({ rid, h }: { rid: string; h: string | null }) {
  const validId = UUID_RE.test(rid);
  const verifyQ = useQuery({
    queryKey: ["report-verify", rid, h],
    queryFn: () => apiGet<ReportVerify>(`/api/reports/${rid}/verify${h ? `?h=${encodeURIComponent(h)}` : ""}`),
    enabled: validId,
  });
  const data = verifyQ.data ?? null;
  const reportData = data?.report ?? null;
  const outcome: ReportVerificationOutcome | null = data?.outcome ?? null;
  const [recomputed, setRecomputed] = useState<string | null>(null);
  const [chain, setChain] = useState<ChainVerification | null>(null);

  // Verifikasi mandiri di browser: hitung ulang hash laporan & seluruh rantai audit.
  useEffect(() => {
    let alive = true;
    if (!reportData) return;
    const p = reportData.payload;
    const audit = async () => {
      const all: AuditChainEntryInput[] = [];
      let after = 0;
      for (let guard = 0; guard < 50; guard++) {
        const page = await apiGet<AuditPage>(`/api/cycles/${reportData.cycleId}/audit${after ? `?after=${after}` : ""}`);
        all.push(...page.items);
        if (page.items.length < 100 || page.nextCursor === null) break;
        after = page.nextCursor;
      }
      return all;
    };
    void Promise.all([
      sha256Hex(
        reportHashInput({
          reportId: reportData.id,
          cycleId: reportData.cycleId,
          v1Hash: p.v1Hash,
          v2Hash: p.v2Hash,
          revision: p.v2Revision,
          summary: p.diffSummary,
          chainHeadHash: reportData.chainHeadHash,
          generatedAt: reportData.generatedAt,
        }),
      ),
      audit().then(verifyChain),
    ]).then(([hash, c]) => {
      if (!alive) return;
      setRecomputed(hash);
      setChain(c);
    });
    return () => {
      alive = false;
    };
  }, [reportData]);

  if (validId && verifyQ.isPending) return <div className="gutter py-24 text-center text-muted">Memeriksa…</div>;

  if (!reportData) {
    return (
      <div className="gutter flex min-h-[60svh] flex-col items-center justify-center py-20 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-scarlet-50 text-scarlet-700">
          <SearchX className="size-7" />
        </span>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">{validId ? "Laporan tidak ditemukan" : "Tautan pengecekan belum lengkap"}</h1>
        <p className="mt-3 max-w-lg text-muted">
          {data?.reason ?? "Pastikan Anda memindai langsung kode QR pada lembaran Berita Acara atau menyalin alamat tautannya secara utuh."}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/verifikasi/laporan" variant="outline">
            Cek laporan lain
          </ButtonLink>
          <ButtonLink href="/sandbox" variant="primary">
            Buka simulasi
          </ButtonLink>
        </div>
      </div>
    );
  }

  const report = {
    id: reportData.id,
    number: reportData.reportNumber,
    hash: reportData.reportHash,
    v1Hash: reportData.payload.v1Hash,
    v2Hash: reportData.payload.v2Hash,
    revision: reportData.payload.v2Revision,
    chainHeadHash: reportData.chainHeadHash,
    generatedAt: reportData.generatedAt,
    summary: reportData.payload.diffSummary,
  };
  const cycle = { id: reportData.cycleId, region: { name: reportData.payload.regionName }, year: reportData.payload.year };
  const o = outcome ? OUTCOME_COPY[outcome] : null;
  const Icon = o?.icon ?? FileSearch;

  return (
    <div className="pb-16">
      {isDemoRegion(reportData.payload.regionName, reportData.payload.district) ? <DemoStrip /> : null}
      <section className={cx("transition-colors", o ? o.tone.split(" ").filter((c) => c.startsWith("bg-") || c.startsWith("text-")).join(" ") : "bg-cloud")}>
        <div className="gutter flex flex-col gap-6 py-12 md:flex-row md:items-center md:py-16">
          <span className="flex size-20 shrink-0 items-center justify-center rounded-3xl bg-white/70 ring-1 ring-current/15">
            <Icon className="size-10" />
          </span>
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] uppercase opacity-70">Hasil Pengecekan · <span className="whitespace-nowrap">{report.number}</span></p>
            <h1 className="mt-2 text-[clamp(2.25rem,5vw,4rem)] leading-[1] font-extrabold tracking-[-0.04em]">{o ? o.title : "Sedang memeriksa…"}</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed opacity-85">{data?.reason ?? o?.desc}</p>
          </div>
        </div>
      </section>

      <div className="gutter mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="p-6 xl:col-span-7">
          <h2 className="text-lg font-bold">Rincian pengecekan kode segel</h2>
          <dl className="mt-5 grid gap-4 text-sm">
            <div className="grid gap-1 md:grid-cols-[13.5rem_1fr]">
              <dt className="text-muted">Kode segel pada laporan</dt>
              <dd className="font-mono text-xs break-all">{report.hash}</dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[13.5rem_1fr]">
              <dt className="text-muted">Hasil cek di perangkat Anda</dt>
              <dd className={cx("font-mono text-xs break-all", recomputed && (recomputed === report.hash ? "text-ok" : "text-scarlet-700"))}>{recomputed ?? "…"}</dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[13.5rem_1fr]">
              <dt className="text-muted">Keutuhan riwayat perubahan</dt>
              <dd className={cx("font-semibold", chain && (chain.valid ? "text-ok" : "text-scarlet-700"))}>
                {!chain ? "…" : chain.valid ? `Aman & utuh · ${chain.entryCount} catatan diperiksa di perangkat Anda` : `Terdeteksi perubahan di catatan #${chain.brokenAtSeq}. ${chain.reason}`}
              </dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[13.5rem_1fr]">
              <dt className="text-muted">Segel hasil suara warga</dt>
              <dd>
                <HashBadge hash={report.v1Hash} />
              </dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[13.5rem_1fr]">
              <dt className="text-muted">Segel anggaran akhir (ke-{report.revision})</dt>
              <dd>
                <HashBadge hash={report.v2Hash} />
              </dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[13.5rem_1fr]">
              <dt className="text-muted">Segel catatan terakhir saat terbit</dt>
              <dd>
                <HashBadge hash={report.chainHeadHash} />
              </dd>
            </div>
          </dl>
        </Card>
        <Card className="flex flex-col gap-5 p-6 xl:col-span-5">
          <div>
            <p className="text-lg font-bold">
              {cycle.region.name} · {cycle.year}
            </p>
            <p className="text-sm text-muted">Diterbitkan {formatDateTime(report.generatedAt)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-ink p-4 text-white">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Usulan terwujud</p>
              <p className="num text-3xl font-bold">{formatPct(report.summary.alignmentScore)}</p>
            </div>
            <div className="rounded-2xl bg-scarlet-50 p-4 text-scarlet-700">
              <p className="text-xs font-semibold tracking-wider uppercase opacity-80">Kegiatan baru</p>
              <p className="num text-3xl font-bold">{formatRupiahShort(report.summary.injectedTotal)}</p>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            <ButtonLink href={`/c/${cycle.id}/laporan`} variant="dark">
              Lihat Berita Acara
            </ButtonLink>
            <ButtonLink href={`/c/${cycle.id}/audit`} variant="outline">
              Riwayat perubahan
            </ButtonLink>
          </div>
        </Card>
      </div>
    </div>
  );
}
