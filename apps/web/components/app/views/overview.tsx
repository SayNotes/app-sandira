"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Play, RotateCcw } from "lucide-react";
import { CYCLE_STATUSES, ROLE_LABELS, type CycleStatus, type SandboxRole } from "@sandira/shared/enums";
import { apiSend } from "@/lib/api/client";
import { launchSandbox, useAudit, useBallot, useDiff, useLeaderboard, useSession, useSwitchRole } from "@/lib/api/hooks";
import { AUDIT_LABELS, STAGE_COPY } from "@/lib/labels";
import { resolveCasePhoto } from "@/lib/media";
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
  const photo = resolveCasePhoto({
    caseSlug: caseSlug ?? id,
    regionName: cycle.region.name,
  });
  const latestReport = cycle.reports[0] ?? null;

  const next = nextStep(cycle.status, role, base, Boolean(ballot.data?.receiptHash), summary?.missingReason ?? 0, summary?.pendingReview ?? 0, isSandbox);
  // Kode segel hanya berguna bagi petugas; warga tetap bisa mengeceknya di Hasil Suara & Laporan Resmi.
  const showSeals = role !== "WARGA" && role !== "PUBLIK";

  return (
    <div className="pb-16">
      {/* pita foto */}
      <section className="relative isolate overflow-hidden">
        <Image src={photo} alt="" fill sizes="100vw" className="-z-10 object-cover object-[50%_45%]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(11_31_51/0.9)_0%,rgb(11_31_51/0.6)_50%,rgb(11_31_51/0.25)_100%)]" />
        <div className="gutter grid gap-8 py-10 text-white md:py-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/70 uppercase">Musyawarah &amp; Anggaran Tahun {cycle.year}</p>
            <h1 className="mt-3 text-[clamp(2rem,4vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.035em]">{cycle.region.name}</h1>
            <p className="mt-2 text-white/75">
              {[cycle.region.district, cycle.region.regency].filter(Boolean).join(", ")} · {cycle.region.type === "DESA" ? "Anggaran Desa (APBDes)" : "Anggaran Kelurahan"}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 ring-1 ring-white/20 backdrop-blur-md sm:grid-cols-4 lg:col-span-6">
            {[
              { k: "Perkiraan dana", v: formatRupiahShort(cycle.region.ceilingBudget) },
              { k: "Jumlah usulan", v: formatNumber(cycle.stats.proposalCount) },
              { k: "Keluarga memilih", v: formatNumber(cycle.stats.ballotCount) },
              { k: "Usulan terwujud", v: summary ? formatPct(summary.alignmentScore) : "—" },
            ].map((s) => (
              <div key={s.k} className="flex flex-col justify-between bg-ink/30 p-4">
                <dt className="text-xs font-semibold tracking-wider text-white/65 uppercase">{s.k}</dt>
                <dd className="num mt-1 text-2xl font-bold">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* langkah berikut: ditaruh paling atas supaya pengguna langsung tahu harus apa */}
      <section className="gutter mt-8">
        <Card className="relative overflow-clip border-0 bg-ink p-6 text-white md:p-8">
        <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-sky/25 blur-2xl" />
        <p className="text-xs font-semibold tracking-[0.16em] text-sky-300 uppercase">{role === "WARGA" ? "Yang perlu Anda lakukan sekarang" : `Langkah berikutnya untuk ${ROLE_LABELS[role]}`}</p>
        <h2 className="mt-3 max-w-xl text-2xl leading-tight font-bold tracking-tight md:text-3xl">{next.title}</h2>
        <p className="mt-2 max-w-xl text-base leading-relaxed text-white/80">{next.desc}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {next.href ? (
            <ButtonLink href={next.href} variant="primary" size="lg">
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
                  <span className="text-xs font-semibold tracking-wide text-muted uppercase">Tahap {i + 1}</span>
                  {done ? (
                    <span className="flex size-6 items-center justify-center rounded-full bg-sky text-white">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  ) : active ? (
                    <span className="rounded-full bg-sky px-2 py-0.5 text-xs font-bold text-white uppercase">aktif</span>
                  ) : null}
                </div>
                <p className={cx("font-bold", !done && !active && "text-muted")}>{STAGE_COPY[s].title}</p>
                <p className="text-xs text-muted">
                  {STAGE_COPY[s].actor}
                  {event && (done || active) ? ` · ${formatDateTime(event.createdAt)}` : ""}
                </p>
                {showSeals && s === "LOCKED" && cycle.v1Hash ? <HashBadge hash={cycle.v1Hash} label="Segel Suara" /> : null}
                {showSeals && s === "DIFFED" && cycle.v2Hash ? <HashBadge hash={cycle.v2Hash} label="Segel Anggaran" /> : null}
                {showSeals && s === "PUBLISHED" && cycle.status === "PUBLISHED" && latestReport ? <HashBadge hash={latestReport.reportHash} label="Segel Laporan" /> : null}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="gutter mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-7">
          {/* peringkat */}
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{cycle.v1Hash ? "Urutan Hasil Suara Warga" : "Urutan Suara Sementara"}</h2>
              <Link href={`${base}/${cycle.v1Hash ? "v1" : "voting"}`} className="text-sm font-semibold text-sky-700 hover:underline">
                Lihat semua
              </Link>
            </div>
            {cycle.status === "DRAFT" ? (
              <p className="mt-4 text-sm text-muted">Pemungutan suara belum dibuka. Urutan usulan akan muncul setelah warga mulai memilih.</p>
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
                <h2 className="text-lg font-bold">Ringkasan perbandingan anggaran</h2>
                <Link href={`${base}/diff`} className="text-sm font-semibold text-sky-700 hover:underline">
                  Lihat rincian
                </Link>
              </div>
              <div className="mt-5 flex items-end gap-6">
                <div>
                  <p className="num text-5xl font-bold tracking-tight text-sky-700">{formatPct(summary.alignmentScore)}</p>
                  <p className="text-xs text-muted">
                    Usulan utama warga yang terwujud, berbobot suara{summary.isProvisional ? " (sementara)" : ""}
                  </p>
                </div>
                <div className="pb-1">
                  <p className="num text-2xl font-bold text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
                  <p className="text-xs text-muted">kegiatan tambahan baru</p>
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
                    <p className="text-xs">belum diberi penjelasan</p>
                  </div>
                  <div className="rounded-xl bg-warn-50 p-3 text-warn">
                    <p className="num text-xl font-bold">{summary.pendingReview}</p>
                    <p className="text-xs">perlu dicek BPD</p>
                  </div>
                </div>
              )}
            </Card>
          ) : null}

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Catatan perubahan terbaru</h2>
              <Link href={`${base}/audit`} className="text-sm font-semibold text-sky-700 hover:underline">
                Lihat semua riwayat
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
                  <span className="hidden font-mono text-xs text-sky-700 sm:block">{e.hash.slice(0, 10)}</span>
                </li>
              ))}
            </ol>
          </Card>

          {(can("voting.open") && cycle.status === "DRAFT") || caseSlug ? (
            <Card className="p-6">
              <h2 className="text-lg font-bold">{caseSlug ? "Pengaturan simulasi" : "Pengaturan pengurus desa"}</h2>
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
                      }, "Pemungutan suara dibuka. Warga sudah bisa mulai memilih usulan.")
                    }
                  >
                    <Play className="size-4" /> Buka pemungutan suara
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
                      }, "Simulasi diulang kembali dari tahap warga memilih.")
                    }
                  >
                    <RotateCcw className="size-3.5" /> Ulangi simulasi dari awal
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
  isSandbox: boolean,
): { title: string; desc: string; href?: string; cta?: string; switchTo?: "WARGA" | "PERANGKAT" | "AUDITOR" | "ADMIN" } {
  switch (status) {
    case "DRAFT":
      if (role === "PERANGKAT") return { title: "Catat daftar usulan hasil musyawarah warga.", desc: "Tambah, ubah, atau rapikan daftar usulan sebelum pemungutan suara dibuka.", href: `${base}/usulan`, cta: "Kelola daftar usulan" };
      if (role === "ADMIN") return { title: "Buka pemungutan suara jika daftar usulan sudah lengkap.", desc: "Setelah dibuka, daftar usulan tidak bisa diubah lagi dan setiap keluarga mulai membagikan 100 poin suara.", href: `${base}/usulan`, cta: "Periksa daftar usulan" };
      return { title: "Daftar usulan warga masih disiapkan perangkat desa.", desc: isSandbox ? "Ganti peran ke Perangkat Desa untuk menambah usulan." : "Pemilihan akan dibuka setelah daftar usulan lengkap. Silakan kembali lagi nanti.", href: `${base}/usulan`, cta: "Lihat daftar usulan", switchTo: "PERANGKAT" };
    case "VOTING":
      if (role === "WARGA")
        return {
          title: hasVoted ? "Pilihan keluarga Anda sudah tersimpan." : "Pilih usulan yang paling dibutuhkan desa.",
          desc: hasVoted ? "Anda masih bisa mengubahnya selama pemilihan belum ditutup." : "Boleh memilih lebih dari satu usulan. Pilihan masih bisa diubah selama pemilihan belum ditutup.",
          href: `${base}/voting`,
          cta: hasVoted ? "Ubah pilihan suara" : "Mulai memilih usulan",
        };
      if (role === "ADMIN") return { title: "Kunci hasil pemungutan suara warga.", desc: "Setelah dikunci, urutan hasil suara tidak bisa diubah lagi oleh siapa pun dan diberi kode segel keaslian.", href: `${base}/v1`, cta: "Kunci hasil suara" };
      return { title: "Warga sedang memilih usulan prioritas.", desc: isSandbox ? "Coba berperan sebagai warga untuk ikut memilih, atau lihat urutan suara sementara." : "Punya kartu kode dari ketua RT/RW? Masuk dulu untuk ikut memilih.", href: isSandbox || role !== "PUBLIK" ? `${base}/voting` : "/masuk", cta: isSandbox || role !== "PUBLIK" ? "Lihat halaman memilih" : "Masuk untuk memilih", switchTo: "WARGA" };
    case "LOCKED":
      if (role === "PERANGKAT") return { title: "Unggah dokumen anggaran akhir desa (APBDes).", desc: "Pilih file Excel (.xlsx) atau CSV maksimal 2 MB. Sistem akan membantu memeriksa isi tabel secara otomatis.", href: `${base}/v2/unggah`, cta: "Unggah anggaran akhir" };
      return { title: "Menunggu perangkat desa mengunggah anggaran akhir.", desc: "Hasil suara warga sudah terkunci aman dan siap dibandingkan dengan anggaran desa.", href: `${base}/v1`, cta: "Lihat hasil suara warga", switchTo: "PERANGKAT" };
    case "DIFFED":
      if (role === "AUDITOR" && pendingReview > 0) return { title: `${pendingReview} kegiatan mirip menunggu pemeriksaan Anda.`, desc: "Periksa apakah usulan warga dan kegiatan di anggaran desa yang namanya mirip ini memang kegiatan yang sama.", href: `${base}/diff?status=PENDING`, cta: "Periksa kegiatan" };
      if (role === "PERANGKAT" && missingReason > 0) return { title: `${missingReason} perubahan anggaran belum diberi penjelasan.`, desc: "Setiap usulan yang dicoret, berubah biaya, atau kegiatan tambahan baru wajib diberi penjelasan yang jelas untuk warga.", href: `${base}/diff?status=NEEDS_REASON`, cta: "Tulis penjelasan" };
      if (role === "ADMIN") return { title: missingReason + pendingReview === 0 ? "Semua penjelasan lengkap. Siap terbitkan Berita Acara." : "Berita Acara belum siap diterbitkan.", desc: missingReason + pendingReview === 0 ? "Laporan resmi dilengkapi kode QR agar warga bisa mengecek keasliannya kapan saja." : `Masih ada ${missingReason} perubahan tanpa penjelasan dan ${pendingReview} kegiatan yang belum diperiksa BPD.`, href: `${base}/laporan`, cta: "Buka Berita Acara" };
      return { title: "Lihat perbandingan usulan warga dengan anggaran akhir desa.", desc: "Lihat usulan mana yang disetujui penuh, berubah biaya, dicoret, atau ada kegiatan tambahan baru beserta penjelasannya.", href: `${base}/diff`, cta: "Lihat perbandingan", switchTo: pendingReview > 0 ? "AUDITOR" : missingReason > 0 ? "PERANGKAT" : undefined };
    case "PUBLISHED":
      return { title: "Berita Acara resmi sudah diterbitkan.", desc: "Warga dapat mengunduh laporan PDF atau memindai kode QR untuk mengecek keasliannya.", href: `${base}/laporan`, cta: "Lihat Berita Acara" };
  }
}

export function OverviewLinkCard({ href, title }: { href: string; title: string }) {
  return (
    <Link href={href} className="flex items-center justify-between rounded-2xl border border-line bg-white p-4 font-semibold hover:border-ink/30">
      {title} <ArrowUpRight className="size-4" />
    </Link>
  );
}
