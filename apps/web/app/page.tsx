import Link from "next/link";
import { CASE_STUDIES } from "@sandira/seed-data";
import {
  FileCheck2,
  GitCompareArrows,
  Lock,
  Vote,
} from "lucide-react";
import { SandboxLauncherButton } from "@/components/home/SandboxLauncherButton";
import { Card, CardBody } from "@/components/ui/card";
import { CycleStatusBadge, DiffStatusBadge } from "@/components/ui/diff-badge";
import { formatRupiah } from "@/lib/format";
import { listPublicRegionsWithCycles } from "@/lib/services/cycle.service";

export const dynamic = "force-dynamic";

const PIPELINE_STEPS = [
  {
    step: "1",
    title: "Quadratic Voting Musrenbang",
    desc: "Setiap KK mendapat 100 kredit suara. Biaya memberi v suara adalah v² sehingga kebutuhan mendesak warga terukur secara adil.",
    icon: Vote,
  },
  {
    step: "2",
    title: "Kunci Commit V1 (SHA-256)",
    desc: "Peringkat usulan warga dibekukan permanen dengan sidik jari digital SHA-256 sebelum masuk tahap penyusunan anggaran.",
    icon: Lock,
  },
  {
    step: "3",
    title: "Policy Diff V1 vs APBDes V2",
    desc: "Draf akhir APBDes disandingkan otomatis: sistem menandai usulan Terealisasi, Berubah Pagu (> 20%), Dicoret, dan Sisipan.",
    icon: GitCompareArrows,
  },
  {
    step: "4",
    title: "Alasan Wajib & Berita Acara QR",
    desc: "Setiap perubahan wajib disertai alasan resmi dalam rantai hash tak terubahkan dan dicetak sebagai PDF ber-QR verifikasi.",
    icon: FileCheck2,
  },
] as const;

export default async function HomePage() {
  const { cycles } = await listPublicRegionsWithCycles();

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero Section: Masalah 1 kalimat + Spesimen langsung Policy Diff */}
      <section className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--brand)]" />
            <span>Kontrol Versi Partisipatif Anggaran Desa &amp; Kelurahan</span>
          </div>

          <h1 className="text-3xl leading-[1.18] font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Kawal usulan warga dari Musrenbang sampai pengesahan APBDes agar tidak hilang tanpa alasan resmi.
          </h1>

          <p className="max-w-[64ch] text-base leading-relaxed text-[var(--text-muted)]">
            Sandira menyandingkan daftar prioritas hasil suara warga (<strong>Commit V1</strong>) dengan pos anggaran akhir pemerintah desa (<strong>Commit V2</strong>) layaknya <em>code review</em>: transparan, terukur, dan terlindungi rantai hash SHA-256.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <SandboxLauncherButton
              slug="sukamaju-2026"
              size="lg"
              label="Coba Studi Kasus: APBDes Sukamaju 2026"
            />
            <Link
              href="/masuk"
              className="inline-flex h-11 items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
            >
              Masuk dengan Token / Akun Staf
            </Link>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Tanpa registrasi · Uji seluruh fitur Warga, Auditor BPD, dan Perangkat Desa dalam 1 klik.
          </p>
        </div>

        {/* Spesimen Visual: Cuplikan nyata layar Policy Diff Sukamaju */}
        <div className="lg:col-span-6">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--text)]">
                  Contoh Telaah Diff · Desa Sukamaju 2026
                </span>
                <span className="rounded border border-[var(--modified-border)] bg-[var(--modified-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--modified)]">
                  Data fiktif demonstrasi
                </span>
              </div>
              <span className="font-mono-num font-semibold text-[var(--text)]">
                Skor Kepatuhan: 62,31%
              </span>
            </div>

            <div className="divide-y divide-[var(--border)] text-xs">
              {/* Baris 1: MATCHED */}
              <div className="grid grid-cols-1 gap-2 p-3.5 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-5">
                  <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    #1 · USL-2026-001 · 96 suara
                  </p>
                  <p className="font-semibold text-[var(--text)]">
                    Perbaikan Drainase RW 03
                  </p>
                  <p className="font-mono-num text-[var(--text-muted)]">
                    V1: Rp180.000.000
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <DiffStatusBadge status="MATCHED" />
                  <p className="font-mono-num mt-1 text-[11px] text-[var(--matched)]">
                    +Rp5.000.000 (+2,8%)
                  </p>
                </div>
                <div className="sm:col-span-4">
                  <p className="font-medium text-[var(--text)]">
                    Normalisasi Saluran Drainase RW 03
                  </p>
                  <p className="font-mono-num text-[var(--text-muted)]">
                    V2: Rp185.000.000
                  </p>
                </div>
              </div>

              {/* Baris 2: DROPPED */}
              <div className="grid grid-cols-1 gap-2 bg-[var(--dropped-bg)]/45 p-3.5 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-5">
                  <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    #2 · USL-2026-002 · 95 suara
                  </p>
                  <p className="font-semibold text-[var(--dropped)] line-through">
                    Renovasi Posyandu Melati
                  </p>
                  <p className="font-mono-num text-[var(--text-muted)]">
                    V1: Rp120.000.000
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <DiffStatusBadge status="DROPPED" />
                </div>
                <div className="sm:col-span-4">
                  <span className="inline-block rounded border border-[var(--injected-border)] bg-[var(--injected-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--injected)]">
                    Belum Ada Alasan Resmi
                  </span>
                </div>
              </div>

              {/* Baris 3: MODIFIED */}
              <div className="grid grid-cols-1 gap-2 bg-[var(--modified-bg)]/45 p-3.5 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-5">
                  <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    #3 · USL-2026-003 · 86 suara
                  </p>
                  <p className="font-semibold text-[var(--text)]">
                    Pavingisasi Jalan Tani Dusun II
                  </p>
                  <p className="font-mono-num text-[var(--text-muted)]">
                    V1: Rp250.000.000
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <DiffStatusBadge status="MODIFIED" />
                  <p className="font-mono-num mt-1 text-[11px] font-semibold text-[var(--modified)]">
                    -Rp125.000.000 (-50,0%)
                  </p>
                </div>
                <div className="sm:col-span-4">
                  <p className="font-medium text-[var(--text)]">
                    Pembangunan Paving Jalan Usaha Tani Dusun II
                  </p>
                  <p className="font-mono-num text-[var(--text-muted)]">
                    V2: Rp125.000.000
                  </p>
                </div>
              </div>

              {/* Baris 4: INJECTED */}
              <div className="grid grid-cols-1 gap-2 bg-[var(--injected-bg)]/45 p-3.5 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-5">
                  <p className="text-[11px] italic text-[var(--text-muted)]">
                    Tidak pernah diusulkan di Commit V1
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <DiffStatusBadge status="INJECTED" />
                </div>
                <div className="sm:col-span-4">
                  <p className="font-semibold text-[var(--injected)]">
                    Pengadaan Gapura &amp; Papan Nama Kantor Desa
                  </p>
                  <p className="font-mono-num font-semibold text-[var(--injected)]">
                    V2: Rp210.000.000
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Tiga Studi Kasus Interaktif */}
      <section className="mt-14 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[var(--text)]">
              Tiga Studi Kasus Interaktif (Mode Sandbox 1-Klik)
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Setiap sesi membuat salinan siklus terisolasi agar Anda bebas memberi suara, mengunci hash, mengonfirmasi diff, dan mencetak PDF.
            </p>
          </div>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Data fiktif untuk demonstrasi
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {CASE_STUDIES.map((cs) => {
            const publicCycle = cycles.find((c) => c.regionName === cs.region.name);

            return (
              <Card key={cs.slug} className="flex flex-col justify-between">
                <CardBody className="flex flex-1 flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                        {cs.badge}
                      </span>
                      {publicCycle?.alignmentScore !== null &&
                      publicCycle?.alignmentScore !== undefined ? (
                        <span className="font-mono-num text-xs font-bold text-[var(--brand)]">
                          Skor {publicCycle.alignmentScore.toLocaleString("id-ID")}%
                        </span>
                      ) : null}
                    </div>

                    <h3 className="text-base font-bold text-[var(--text)]">
                      {cs.headline}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {cs.region.district}, {cs.region.regency} · Pagu indikatif{" "}
                      <span className="font-mono-num font-medium text-[var(--text)]">
                        {formatRupiah(cs.region.ceilingBudget)}
                      </span>
                    </p>
                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                      {cs.summary}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2">
                    <SandboxLauncherButton
                      slug={cs.slug}
                      variant={cs.slug === "sukamaju-2026" ? "primary" : "secondary"}
                      label="Coba Studi Kasus (Sandbox)"
                      className="w-full"
                    />
                    {publicCycle ? (
                      <Link
                        href={`/c/${publicCycle.id}/diff`}
                        className="flex h-8 w-full items-center justify-center rounded-[8px] text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-soft)]"
                      >
                        Lihat Hasil Diff Publik
                      </Link>
                    ) : null}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Alur 4 Langkah */}
      <section className="mt-14 space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[var(--text)]">
            Alur Pengawalan Empat Tahap
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Siklus bergerak satu arah tanpa bisa dibuka mundur setelah Commit V1 terkunci.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step}>
                <CardBody className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-blue-200 bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand)]">
                      {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text)]">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.desc}
                  </p>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Daftar Siklus Anggaran Publik */}
      {cycles.length > 0 ? (
        <section className="mt-14 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--text)]">
              Siklus Anggaran Terdaftar
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Seluruh dokumen perencanaan dan jejak audit dapat diperiksa terbuka oleh masyarakat tanpa login.
            </p>
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-4 py-3">Wilayah</th>
                  <th className="px-4 py-3">Tahun</th>
                  <th className="px-4 py-3">Status Siklus</th>
                  <th className="px-4 py-3">Pagu Indikatif</th>
                  <th className="px-4 py-3">Skor Kepatuhan</th>
                  <th className="px-4 py-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {cycles.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--surface-subtle)]/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--text)]">{c.regionName}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {[c.district, c.regency].filter(Boolean).join(", ")}
                      </p>
                    </td>
                    <td className="font-mono-num px-4 py-3 font-medium">{c.year}</td>
                    <td className="px-4 py-3">
                      <CycleStatusBadge status={c.status} />
                    </td>
                    <td className="font-mono-num px-4 py-3">
                      {formatRupiah(c.ceilingBudget)}
                    </td>
                    <td className="font-mono-num px-4 py-3 font-semibold">
                      {c.alignmentScore !== null
                        ? `${c.alignmentScore.toLocaleString("id-ID")}%`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/c/${c.id}`}
                        className="inline-flex h-8 items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                      >
                        Buka Siklus
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
