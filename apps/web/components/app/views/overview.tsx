"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Play, RotateCcw } from "lucide-react";
import { CYCLE_STATUSES, ROLE_LABELS, type CycleStatus, type SandboxRole } from "@sandira/shared/enums";
import { apiSend } from "@/lib/api/client";
import { launchSandbox, useAudit, useBallot, useDiff, useLeaderboard, useSession, useSwitchRole } from "@/lib/api/hooks";
import { AUDIT_LABELS, STAGE_COPY } from "@/lib/labels";
import { CASE_PHOTOS, PHOTOS } from "@/lib/media";
import { formatDateTime, formatNumber, formatPct, formatRupiahShort } from "@/lib/format";
import { Button, ButtonLink, Card, DIFF_STYLE, StatusChip, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { HashBadge, useAction } from "../kit";

const STAGE_EVENT: Record<CycleStatus, string> = {
  DRAFT: "CYCLE_CREATED",
  VOTING: "VOTING_OPENED",
  LOCKED: "V1_LOCKED",
  DIFFED: "DIFF_COMPUTED",
  PUBLISHED: "CYCLE_PUBLISHED",
};

export function OverviewView() {
  const { id, cycle, role, can, isSandbox, refresh } = useCycleCtx();
  const { session } = useSession();
  const { busy, run } = useAction();
  const switchRole = useSwitchRole();
  const router = useRouter();
  const base = `/c/${id}`;
  const hasDiff = cycle.status === "DIFFED" || cycle.status === "PUBLISHED";
  const diffQ = useDiff(id, hasDiff);
  const summary = hasDiff ? (diffQ.data?.summary ?? null) : null;
  const diffRows = diffQ.data?.rows.length ?? 0;
  const board = useLeaderboard(id, cycle.status === "VOTING");
  const ranked = board.data?.items ?? [];
  const audit = useAudit(id).data ?? [];
  const ballot = useBallot(id, role === "WARGA" && cycle.status === "VOTING");
  const currentIdx = CYCLE_STATUSES.indexOf(cycle.status);
  const maxVotes = Math.max(1, ...ranked.map((p) => p.totalVotes));
  const caseSlug = isSandbox ? session.caseSlug : undefined;
  const photo = (caseSlug && CASE_PHOTOS[caseSlug as keyof typeof CASE_PHOTOS]) || PHOTOS.kawasanInti;
  const latestReport = cycle.reports[0] ?? null;

  const next = nextStep(cycle.status, role, base, Boolean(ballot.data?.receiptHash), summary?.missingReason ?? 0, summary?.pendingReview ?? 0);

  return (
    <div className="pb-16">
      {/* pita foto */}
      <section className="relative isolate overflow-hidden">
        <Image src={photo} alt="" fill sizes="100vw" className="-z-10 object-cover object-[50%_45%]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(11_31_51/0.9)_0%,rgb(11_31_51/0.6)_50%,rgb(11_31_51/0.25)_100%)]" />
        <div className="gutter grid gap-8 py-10 text-white md:py-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/70 uppercase">Siklus anggaran {cycle.year}</p>
            <h1 className="mt-3 text-[clamp(2rem,4vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.035em]">{cycle.region.name}</h1>
            <p className="mt-2 text-white/75">
              {[cycle.region.district, cycle.region.regency].filter(Boolean).join(", ")} · {cycle.region.type === "DESA" ? "APBDes" : "APBD Kelurahan"}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 ring-1 ring-white/20 backdrop-blur-md sm:grid-cols-4 lg:col-span-6">
            {[
              { k: "Pagu indikatif", v: formatRupiahShort(cycle.region.ceilingBudget) },
              { k: "Usulan V1", v: formatNumber(cycle.stats.proposalCount) },
              { k: "Surat suara", v: formatNumber(cycle.stats.ballotCount) },
              { k: "Skor kepatuhan", v: summary ? formatPct(summary.alignmentScore) : "—" },
            ].map((s) => (
              <div key={s.k} className="bg-ink/30 p-4">
                <dt className="text-[11px] font-semibold tracking-wider text-white/65 uppercase">{s.k}</dt>
                <dd className="num mt-1 text-2xl font-bold">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* tahap */}
      <section className="gutter mt-8">
        <ol className="grid gap-3 md:grid-cols-5">
          {CYCLE_STATUSES.map((s, i) => {
            const done = i < currentIdx || (i === currentIdx && s === "PUBLISHED");
            const active = i === currentIdx && s !== "PUBLISHED";
            const event = audit.find((e) => e.action === STAGE_EVENT[s]);
            return (
              <li
                key={s}
                className={cx(
                  "flex flex-col gap-2 rounded-2xl border p-4 transition",
                  active ? "border-sky bg-white shadow-soft ring-4 ring-sky/10" : done ? "border-line bg-white" : "border-dashed border-line-strong bg-cloud",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold tracking-wider text-muted">0{i + 1} · {s}</span>
                  {done ? (
                    <span className="flex size-6 items-center justify-center rounded-full bg-sky text-white">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  ) : active ? (
                    <span className="rounded-full bg-sky px-2 py-0.5 text-[10px] font-bold text-white uppercase">aktif</span>
                  ) : null}
                </div>
                <p className={cx("font-bold", !done && !active && "text-muted")}>{STAGE_COPY[s].title}</p>
                <p className="text-xs text-muted">
                  {STAGE_COPY[s].actor}
                  {event && (done || active) ? ` · ${formatDateTime(event.createdAt)}` : ""}
                </p>
                {s === "LOCKED" && cycle.v1Hash ? <HashBadge hash={cycle.v1Hash} label="V1" /> : null}
                {s === "DIFFED" && cycle.v2Hash ? <HashBadge hash={cycle.v2Hash} label="V2" /> : null}
                {s === "PUBLISHED" && cycle.status === "PUBLISHED" && latestReport ? <HashBadge hash={latestReport.reportHash} label="BA" /> : null}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="gutter mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-7">
          {/* langkah berikut */}
          <Card className="relative overflow-clip border-0 bg-ink p-6 text-white md:p-8">
            <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-sky/25 blur-2xl" />
            <p className="text-xs font-semibold tracking-[0.16em] text-sky-300 uppercase">Langkah berikutnya untuk {ROLE_LABELS[role]}</p>
            <h2 className="mt-3 max-w-xl text-2xl leading-tight font-bold tracking-tight md:text-3xl">{next.title}</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">{next.desc}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {next.href ? (
                <ButtonLink href={next.href} variant="primary">
                  {next.cta} <ArrowRight className="size-4" />
                </ButtonLink>
              ) : null}
              {next.switchTo && isSandbox && next.switchTo !== "ADMIN" ? (
                <Button variant="light" disabled={!!busy} onClick={() => run("role", () => switchRole(next.switchTo as SandboxRole, id))}>
                  Ganti ke {ROLE_LABELS[next.switchTo]}
                </Button>
              ) : null}
            </div>
          </Card>

          {/* peringkat */}
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{cycle.v1Hash ? "Peringkat Commit V1" : "Peringkat sementara"}</h2>
              <Link href={`${base}/${cycle.v1Hash ? "v1" : "voting"}`} className="text-sm font-semibold text-sky-700 hover:underline">
                Lihat semua
              </Link>
            </div>
            {cycle.status === "DRAFT" ? (
              <p className="mt-4 text-sm text-muted">Voting belum dibuka. Peringkat muncul setelah warga mulai memberi suara.</p>
            ) : (
              <ol className="mt-5 flex flex-col gap-3">
                {ranked.slice(0, 6).map((p) => (
                  <li key={p.id} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3">
                    <span className="num text-sm font-bold text-muted">#{p.rank}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{p.title}</p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cloud">
                        <div className="h-full rounded-full bg-sky" style={{ width: `${(p.totalVotes / maxVotes) * 100}%` }} />
                      </div>
                    </div>
                    <span className="num text-sm font-semibold">{p.totalVotes}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6 xl:col-span-5">
          {summary ? (
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Ringkasan perbandingan</h2>
                <Link href={`${base}/diff`} className="text-sm font-semibold text-sky-700 hover:underline">
                  Buka diff
                </Link>
              </div>
              <div className="mt-5 flex items-end gap-6">
                <div>
                  <p className="num text-5xl font-bold tracking-tight text-sky-700">{formatPct(summary.alignmentScore)}</p>
                  <p className="text-xs text-muted">
                    Skor Kepatuhan Aspirasi{summary.isProvisional ? " (sementara)" : ""}
                  </p>
                </div>
                <div className="pb-1">
                  <p className="num text-2xl font-bold text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
                  <p className="text-xs text-muted">proyek sisipan</p>
                </div>
              </div>
              <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-cloud">
                {(Object.keys(summary.counts) as Array<keyof typeof summary.counts>).map((k) =>
                  summary.counts[k] > 0 ? (
                    <div key={k} className={DIFF_STYLE[k].bar} style={{ width: `${(summary.counts[k] / Math.max(1, diffRows)) * 100}%` }} title={k} />
                  ) : null,
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {(Object.keys(summary.counts) as Array<keyof typeof summary.counts>).map((k) =>
                  summary.counts[k] > 0 ? (
                    <span key={k} className="flex items-center gap-1.5">
                      <StatusChip status={k} />
                      <span className="num text-sm font-bold">{summary.counts[k]}</span>
                    </span>
                  ) : null,
                )}
              </div>
              {(summary.missingReason > 0 || summary.pendingReview > 0) && (
                <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-scarlet-50 p-3 text-scarlet-700">
                    <p className="num text-xl font-bold">{summary.missingReason}</p>
                    <p className="text-xs">belum ada alasan resmi</p>
                  </div>
                  <div className="rounded-xl bg-warn-50 p-3 text-warn">
                    <p className="num text-xl font-bold">{summary.pendingReview}</p>
                    <p className="text-xs">perlu konfirmasi auditor</p>
                  </div>
                </div>
              )}
            </Card>
          ) : null}

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Aktivitas terbaru</h2>
              <Link href={`${base}/audit`} className="text-sm font-semibold text-sky-700 hover:underline">
                Jejak audit
              </Link>
            </div>
            <ol className="mt-4 flex flex-col">
              {[...audit].reverse().slice(0, 6).map((e) => (
                <li key={e.seq} className="flex gap-3 border-b border-line py-3 last:border-0">
                  <span className="num mt-0.5 font-mono text-xs text-muted">#{e.seq}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{AUDIT_LABELS[e.action]}</p>
                    <p className="text-xs text-muted">
                      {ROLE_LABELS[e.actorRole]} · {formatDateTime(e.createdAt)}
                    </p>
                  </div>
                  <span className="hidden font-mono text-[11px] text-sky-700 sm:block">{e.hash.slice(0, 10)}</span>
                </li>
              ))}
            </ol>
          </Card>

          {(can("voting.open") && cycle.status === "DRAFT") || caseSlug ? (
            <Card className="p-6">
              <h2 className="text-lg font-bold">{caseSlug ? "Kendali sandbox" : "Kendali admin"}</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {cycle.status === "DRAFT" && can("voting.open") ? (
                  <Button
                    variant="sky"
                    size="sm"
                    disabled={!!busy}
                    onClick={() =>
                      run("open", async () => {
                        await apiSend("POST", `/api/cycles/${id}/open-voting`);
                        await refresh();
                      }, "Voting QV dibuka. Warga bisa mulai memberi suara.")
                    }
                  >
                    <Play className="size-4" /> Buka voting
                  </Button>
                ) : null}
                {caseSlug ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!!busy}
                    onClick={() =>
                      run("reset", async () => {
                        const launched = await launchSandbox(caseSlug);
                        router.push(`/c/${launched.cycleId}`);
                      }, "Sandbox baru dibuat dari tahap VOTING.")
                    }
                  >
                    <RotateCcw className="size-3.5" /> Ulang sandbox dari awal
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function nextStep(
  status: CycleStatus,
  role: string,
  base: string,
  hasVoted: boolean,
  missingReason: number,
  pendingReview: number,
): { title: string; desc: string; href?: string; cta?: string; switchTo?: "WARGA" | "PERANGKAT" | "AUDITOR" | "ADMIN" } {
  switch (status) {
    case "DRAFT":
      if (role === "PERANGKAT") return { title: "Lengkapi daftar usulan Musrenbang.", desc: "Tambah, ubah, atau hapus usulan selama status masih DRAFT.", href: `${base}/usulan`, cta: "Kelola usulan" };
      if (role === "ADMIN") return { title: "Buka voting setelah usulan lengkap.", desc: "Begitu voting dibuka, usulan dibekukan dan warga mulai membagi 100 kredit.", href: `${base}/usulan`, cta: "Periksa usulan" };
      return { title: "Usulan masih disusun perangkat desa.", desc: "Ganti ke Perangkat Desa untuk mengelola usulan, atau Admin untuk membuka voting.", switchTo: "PERANGKAT" };
    case "VOTING":
      if (role === "WARGA")
        return {
          title: hasVoted ? "Suara Anda tersimpan. Masih bisa diubah." : "Bagikan 100 kredit ke usulan prioritas Anda.",
          desc: "Biaya n suara = n² kredit. Sistem menyimpan bukti suara ber-hash.",
          href: `${base}/voting`,
          cta: hasVoted ? "Ubah alokasi" : "Mulai memberi suara",
        };
      if (role === "ADMIN") return { title: "Kunci hasil voting menjadi Commit V1.", desc: "Setelah dikunci, peringkat tidak bisa diubah dan hash SHA-256 diterbitkan.", href: `${base}/v1`, cta: "Kunci Commit V1" };
      return { title: "Voting sedang berlangsung.", desc: "Coba sebagai warga untuk merasakan biaya kuadratik, atau pantau peringkat langsung.", href: `${base}/voting`, cta: "Lihat ruang voting", switchTo: "WARGA" };
    case "LOCKED":
      if (role === "PERANGKAT") return { title: "Unggah APBDes final (Commit V2).", desc: "CSV atau Excel maks. 2 MB. Sistem menebak kolom dan menampilkan galat per baris.", href: `${base}/v2/unggah`, cta: "Unggah V2" };
      return { title: "Menunggu perangkat desa mengunggah APBDes final.", desc: "Commit V1 sudah terkunci dan bisa diverifikasi siapa saja.", href: `${base}/v1`, cta: "Lihat Commit V1", switchTo: "PERANGKAT" };
    case "DIFFED":
      if (role === "AUDITOR" && pendingReview > 0) return { title: `${pendingReview} pasangan menunggu konfirmasi Anda.`, desc: "Periksa pasangan yang skor keyakinannya meragukan, lalu terima atau tolak.", href: `${base}/diff?status=PENDING`, cta: "Telaah pasangan" };
      if (role === "PERANGKAT" && missingReason > 0) return { title: `${missingReason} baris belum punya alasan resmi.`, desc: "Baris Dicoret, Berubah Pagu, dan Sisipan wajib diberi kategori, catatan, dan tautan berita acara.", href: `${base}/diff?status=NEEDS_REASON`, cta: "Isi alasan" };
      if (role === "ADMIN") return { title: missingReason + pendingReview === 0 ? "Semua siap. Terbitkan Berita Acara." : "Berita Acara belum bisa diterbitkan.", desc: missingReason + pendingReview === 0 ? "Laporan PDF ber-QR akan bisa diverifikasi publik." : `Masih ada ${missingReason} alasan kosong dan ${pendingReview} pasangan belum dikonfirmasi.`, href: `${base}/laporan`, cta: "Buka Berita Acara" };
      return { title: "Lihat apa yang berubah dari usulan warga.", desc: "Saring per status, lihat skor keyakinan pencocokan, dan alasan resmi perangkat desa.", href: `${base}/diff`, cta: "Buka perbandingan", switchTo: pendingReview > 0 ? "AUDITOR" : missingReason > 0 ? "PERANGKAT" : undefined };
    case "PUBLISHED":
      return { title: "Berita Acara sudah terbit.", desc: "Pindai QR atau buka halaman verifikasi untuk memastikan laporan asli dan utuh.", href: `${base}/laporan`, cta: "Lihat Berita Acara" };
  }
}

export function OverviewLinkCard({ href, title }: { href: string; title: string }) {
  return (
    <Link href={href} className="flex items-center justify-between rounded-2xl border border-line bg-white p-4 font-semibold hover:border-ink/30">
      {title} <ArrowUpRight className="size-4" />
    </Link>
  );
}
