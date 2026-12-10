"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, FileSearch, ScanLine, SearchX } from "lucide-react";
import type { ReportVerificationOutcome } from "@sandira/shared";
import { useDemo } from "@/lib/demo/store";
import { reportPayload, verifyChain, verifyReport, type ChainVerification } from "@/lib/demo/logic";
import type { DemoCycle } from "@/lib/demo/types";
import { sha256Hex } from "@/lib/crypto";
import { PHOTOS } from "@/lib/media";
import { formatDateTime, formatPct, formatRupiahShort } from "@/lib/format";
import { ButtonLink, Card, inputLargeClass, cx } from "@/components/ui";
import { HashBadge } from "@/components/app/kit";
import { OUTCOME_COPY } from "@/components/app/views/report";

function findReport(cycles: Record<string, DemoCycle>, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  return Object.values(cycles).find((c) => c.report && (c.report.id.toLowerCase() === q || c.report.hash === q)) ?? null;
}

export function VerifyIndexView() {
  const router = useRouter();
  const { cycles, hydrated } = useDemo();
  const [query, setQuery] = useState("");
  const [notFound, setNotFound] = useState(false);
  const published = Object.values(cycles).filter((c) => c.report);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <Image src={PHOTOS.rsNusantara} alt="" fill preload sizes="100vw" className="-z-10 object-cover object-[50%_45%] opacity-50" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b1f33_15%,rgb(11_31_51/0.55)_65%,rgb(11_31_51/0.25))]" />
        <div className="gutter grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-sky-300 uppercase">
              <ScanLine className="size-4" /> Verifikasi Berita Acara · F-18
            </p>
            <h1 className="mt-4 text-[clamp(2.5rem,6vw,5.25rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
              Asli atau
              <br />
              sudah diubah?
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/75">
              Pindai QR di Berita Acara, atau masukkan nomornya. Sandira menghitung ulang hash laporan dan seluruh jejak audit, lalu memberi salah satu dari tiga hasil.
            </p>
          </div>
          <form
            className="flex flex-col gap-3 rounded-[var(--radius-card)] bg-white p-5 text-ink shadow-lift lg:col-span-5"
            onSubmit={(e) => {
              e.preventDefault();
              const hit = findReport(cycles, query);
              if (hit?.report) router.push(`/verifikasi/laporan/${hit.report.id}`);
              else if (/^BA-/i.test(query.trim())) router.push(`/verifikasi/laporan/${encodeURIComponent(query.trim().toUpperCase())}`);
              else setNotFound(true);
            }}
          >
            <label htmlFor="ba-query" className="text-sm font-bold">
              Nomor Berita Acara atau hash laporan
            </label>
            <input
              id="ba-query"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setNotFound(false);
              }}
              placeholder="BA-SUKA-2026-XXXX"
              className={cx(inputLargeClass, "font-mono tracking-wide")}
            />
            {notFound ? <p className="text-sm font-medium text-scarlet-700">Tidak ada laporan dengan nomor atau hash itu di sandbox browser ini.</p> : null}
            <button type="submit" disabled={!query.trim()} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-scarlet px-6 text-sm font-semibold text-white transition hover:bg-scarlet-600 disabled:opacity-50">
              Periksa keaslian <ArrowRight className="size-4" />
            </button>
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
              <p className="mt-auto font-mono text-[11px] opacity-70">{k}</p>
            </div>
          );
        })}
      </section>

      <section className="gutter pb-16">
        <h2 className="text-lg font-bold">Berita Acara di browser ini</h2>
        {!hydrated ? (
          <div className="mt-4 h-24 animate-pulse rounded-2xl bg-line/50" />
        ) : published.length === 0 ? (
          <Card className="mt-4 flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Belum ada Berita Acara yang terbit. Terbitkan satu dari studi kasus untuk mencoba alur verifikasi.</p>
            <ButtonLink href="/c/sukamaju-2026/laporan" variant="dark" size="sm">
              Buka Berita Acara Sukamaju
            </ButtonLink>
          </Card>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {published.map((c) => (
              <Link key={c.id} href={`/verifikasi/laporan/${c.report!.id}`} className="group flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-white p-5 transition hover:border-ink/30">
                <p className="font-mono text-sm font-bold">{c.report!.id}</p>
                <p className="font-semibold">
                  {c.region.name} · {c.year}
                </p>
                <p className="text-xs text-muted">Terbit {formatDateTime(c.report!.generatedAt)}</p>
                <span className="mt-2 flex items-center gap-1 text-sm font-semibold text-sky-700">
                  Verifikasi <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function VerifyReportView({ rid }: { rid: string }) {
  const { cycles, hydrated } = useDemo();
  const cycle = findReport(cycles, rid);
  const [outcome, setOutcome] = useState<ReportVerificationOutcome | null>(null);
  const [recomputed, setRecomputed] = useState<string | null>(null);
  const [chain, setChain] = useState<ChainVerification | null>(null);

  useEffect(() => {
    let alive = true;
    if (!cycle?.report) return;
    const { hash: _stored, ...rest } = cycle.report;
    void Promise.all([verifyReport(cycle), sha256Hex(reportPayload(cycle, rest)), verifyChain(cycle.audit)]).then(([o, h, c]) => {
      if (!alive) return;
      setOutcome(o);
      setRecomputed(h);
      setChain(c);
    });
    return () => {
      alive = false;
    };
  }, [cycle]);

  if (!hydrated) return <div className="gutter py-24 text-center text-muted">Memeriksa…</div>;

  if (!cycle?.report) {
    return (
      <div className="gutter flex min-h-[60svh] flex-col items-center justify-center py-20 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-scarlet-50 text-scarlet-700">
          <SearchX className="size-7" />
        </span>
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Laporan {rid} tidak ditemukan</h1>
        <p className="mt-3 max-w-lg text-muted">
          Di sandbox, Berita Acara hanya tersimpan di browser tempat ia diterbitkan. Buka tautan ini dari browser yang sama, atau terbitkan ulang dari studi kasus.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/verifikasi/laporan" variant="outline">
            Cari nomor lain
          </ButtonLink>
          <ButtonLink href="/sandbox" variant="primary">
            Buka sandbox
          </ButtonLink>
        </div>
      </div>
    );
  }

  const report = cycle.report;
  const o = outcome ? OUTCOME_COPY[outcome] : null;
  const Icon = o?.icon ?? FileSearch;

  return (
    <div className="pb-16">
      <section className={cx("transition-colors", o ? o.tone.split(" ").filter((c) => c.startsWith("bg-") || c.startsWith("text-")).join(" ") : "bg-cloud")}>
        <div className="gutter flex flex-col gap-6 py-12 md:flex-row md:items-center md:py-16">
          <span className="flex size-20 shrink-0 items-center justify-center rounded-3xl bg-white/70 ring-1 ring-current/15">
            <Icon className="size-10" />
          </span>
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] uppercase opacity-70">Hasil verifikasi · {report.id}</p>
            <h1 className="mt-2 text-[clamp(2.25rem,5vw,4rem)] leading-[1] font-extrabold tracking-[-0.04em]">{o ? o.title : "Menghitung ulang…"}</h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed opacity-85">{o?.desc ?? "Hash laporan dan seluruh rantai audit sedang dihitung ulang di browser Anda."}</p>
          </div>
        </div>
      </section>

      <div className="gutter mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="p-6 xl:col-span-7">
          <h2 className="text-lg font-bold">Pemeriksaan hash</h2>
          <dl className="mt-5 grid gap-4 text-sm">
            <div className="grid gap-1 md:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Hash tercetak di laporan</dt>
              <dd className="font-mono text-xs break-all">{report.hash}</dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Hash dihitung ulang</dt>
              <dd className={cx("font-mono text-xs break-all", recomputed && (recomputed === report.hash ? "text-ok" : "text-scarlet-700"))}>{recomputed ?? "…"}</dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Rantai jejak audit</dt>
              <dd className={cx("font-semibold", chain && (chain.valid ? "text-ok" : "text-scarlet-700"))}>
                {!chain ? "…" : chain.valid ? `Utuh · ${chain.entryCount} entri dihitung ulang` : `Putus di entri #${chain.brokenAtSeq}. ${chain.reason}`}
              </dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Commit V1</dt>
              <dd>
                <HashBadge hash={report.v1Hash} />
              </dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Commit V2 rev {report.revision}</dt>
              <dd>
                <HashBadge hash={report.v2Hash} />
              </dd>
            </div>
            <div className="grid gap-1 md:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Kepala jejak audit saat terbit</dt>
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
            <p className="text-sm text-muted">Terbit {formatDateTime(report.generatedAt)}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-ink p-4 text-white">
              <p className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">Skor kepatuhan</p>
              <p className="num text-3xl font-bold">{formatPct(report.summary.alignmentScore)}</p>
            </div>
            <div className="rounded-2xl bg-scarlet-50 p-4 text-scarlet-700">
              <p className="text-[11px] font-semibold tracking-wider uppercase opacity-80">Proyek sisipan</p>
              <p className="num text-3xl font-bold">{formatRupiahShort(report.summary.injectedTotal)}</p>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            <ButtonLink href={`/c/${cycle.id}/laporan`} variant="dark">
              Lihat Berita Acara
            </ButtonLink>
            <ButtonLink href={`/c/${cycle.id}/audit`} variant="outline">
              Jejak audit
            </ButtonLink>
          </div>
        </Card>
      </div>
    </div>
  );
}
