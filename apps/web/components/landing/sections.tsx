import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  FileCheck2,
  Fingerprint,
  GitCompareArrows,
  Landmark,
  Link2,
  Lock,
  QrCode,
  ShieldCheck,
  UsersRound,
  Vote,
} from "lucide-react";
import { DIFF_STATUS_LABELS } from "@sandira/shared/enums";
import { CASE_PHOTOS, PHOTOS } from "@/lib/media";
import { caseSnapshot } from "@/lib/demo/seed";
import type { CaseSlug } from "@/lib/demo/types";
import { formatPct, formatRupiah, formatRupiahShort, formatSignedPct } from "@/lib/format";
import { ButtonLink, Card, DIFF_STYLE, Eyebrow, SectionTitle, StatusChip, cx } from "@/components/ui";
import { QvPlayground } from "./qv-playground";

/* ------------------------------------------------------------- tentang */

export function AboutSection() {
  const stats = [
    { value: "100", unit: "kredit", label: "Suara per KK, biaya = suara²" },
    { value: "SHA‑256", unit: "", label: "Sidik jari Commit V1 & V2" },
    { value: "<1", unit: "detik", label: "Diff 500 × 500 baris" },
    { value: "0", unit: "NIK", label: "Nomor KK/NIK tidak disimpan" },
  ];
  return (
    <section id="tentang" className="gutter scroll-mt-6 py-20 md:py-28">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <SectionTitle
            eyebrow="Kenapa Sandira"
            title={<>Suara warga sering hilang di antara Musrenbang dan APBDes.</>}
            desc="Usulan disepakati di musyawarah, lalu berubah diam-diam ketika anggaran disahkan. Sandira mengunci prioritas warga, membandingkannya baris demi baris dengan APBDes final, dan mewajibkan alasan resmi untuk setiap perubahan, seperti git diff untuk anggaran desa."
          />
          <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col gap-2 bg-white p-5 md:p-6">
                <dt className="order-2 text-[13px] leading-snug text-muted">{s.label}</dt>
                <dd className="num order-1 text-[1.75rem] font-bold tracking-tight whitespace-nowrap xl:text-[2.5rem]">
                  {s.value}
                  {s.unit ? <span className="ml-1 text-base font-semibold text-muted">{s.unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <figure className="relative min-h-[420px] overflow-hidden rounded-[28px] lg:col-span-5">
          <Image src={PHOTOS.pemungutanSuara} alt="Warga memasukkan surat suara di Nusantara" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
          <figcaption className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/70 uppercase">1 KK = 1 hak suara</p>
            <p className="mt-2 max-w-sm text-lg leading-snug font-semibold">
              Token sekali pakai dari panitia RT/RW. Sistem hanya menyimpan hash tokennya.
            </p>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- alur */

const FLOW = [
  {
    code: "DRAFT",
    title: "Usulan Musrenbang dicatat",
    desc: "Perangkat desa memasukkan usulan hasil musyawarah: judul, kategori, lokasi, dan estimasi biaya.",
    actor: "Perangkat Desa",
    photo: PHOTOS.kemenko,
    icon: Building2,
  },
  {
    code: "VOTING",
    title: "Warga memberi suara QV",
    desc: "Setiap KK membagi 100 kredit ke usulan prioritas. Peringkat diperbarui otomatis.",
    actor: "Warga",
    photo: PHOTOS.pemungutanSuara,
    icon: Vote,
  },
  {
    code: "LOCKED",
    title: "Commit V1 dikunci",
    desc: "Admin membekukan hasil voting menjadi Commit V1 dengan hash SHA-256 yang bisa dicek siapa saja.",
    actor: "Admin",
    photo: PHOTOS.istanaGaruda,
    icon: Lock,
  },
  {
    code: "DIFFED",
    title: "APBDes final dibandingkan",
    desc: "File APBDes diunggah, lalu sistem mencocokkan V1 dan V2 dan memberi status per baris.",
    actor: "Perangkat Desa",
    photo: PHOTOS.kawasanInti,
    icon: GitCompareArrows,
  },
  {
    code: "PUBLISHED",
    title: "Berita Acara terbit",
    desc: "Setiap perubahan wajib beralasan. Berita Acara PDF ber-QR bisa diverifikasi publik.",
    actor: "Admin",
    photo: PHOTOS.plazaSeremoni,
    icon: FileCheck2,
  },
];

export function FlowSection() {
  return (
    <section id="alur" className="scroll-mt-6 border-y border-line bg-white py-20 md:py-28">
      <div className="gutter flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionTitle
          eyebrow="Alur kerja"
          title={<>Satu siklus, lima status, <span className="text-sky">tanpa jalan pintas.</span></>}
          desc="Status hanya bisa maju berurutan. Setelah dikunci, data V1 dan jejak audit tidak bisa diubah tanpa ketahuan."
          className="max-w-3xl"
        />
        <ButtonLink href="/sandbox" variant="dark" size="lg" className="self-start md:self-auto">
          Jalankan siklusnya <ArrowRight className="size-4" />
        </ButtonLink>
      </div>
      <ol className="gutter mt-14 grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col gap-4 overflow-x-auto pb-4 sm:auto-cols-[46%] lg:grid-flow-row lg:grid-cols-5 lg:overflow-visible lg:pb-0">
        {FLOW.map((step, i) => {
          const Icon = step.icon;
          return (
            <li key={step.code} className="group flex snap-start flex-col">
              <div className="flex items-center gap-3 pb-4">
                <span className="num flex size-9 items-center justify-center rounded-lg bg-sky-50 text-sm font-bold text-sky-700">0{i + 1}</span>
                <span className="font-mono text-[11px] tracking-[0.18em] text-muted">{step.code}</span>
                {i < FLOW.length - 1 ? <span className="hidden h-px flex-1 bg-line-strong lg:block" /> : null}
              </div>
              <h3 className="text-lg leading-snug font-bold tracking-tight">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.desc}</p>
              <div className="relative mt-5 aspect-[4/5] overflow-hidden rounded-2xl">
                <Image src={step.photo} alt="" fill sizes="(min-width: 1024px) 20vw, 78vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink backdrop-blur">
                  <Icon className="size-3.5 text-sky-700" /> {step.actor}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ----------------------------------------------------------- fitur QV */

export function QvSection() {
  return (
    <section id="fitur" className="gutter scroll-mt-6 py-20 md:py-28">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionTitle
            eyebrow="Quadratic Voting"
            title={<>Suara kedua lebih mahal dari yang pertama.</>}
            desc="Setiap KK punya 100 kredit. Memberi n suara ke satu usulan memakan n² kredit, jadi dukungan kuat tetap mungkin, tapi suara harus dibagi dengan bijak."
          />
          <ul className="mt-8 flex flex-col gap-3 text-sm">
            {[
              "Sisa kredit & biaya suara berikutnya tampil langsung",
              "Alokasi bisa diubah selama voting masih dibuka",
              "Divalidasi ulang di server: total ≤ 100 kredit",
              "Bukti suara (receipt) ber-hash untuk tiap pemilih",
            ].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sky text-white">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-8">
          <QvPlayground />
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------- pratinjau diff */

export function DiffPreviewSection() {
  const { proposals, items, rows, summary, def } = caseSnapshot("sukamaju-2026");
  const byV1 = new Map(proposals.map((p) => [p.id, p]));
  const byV2 = new Map(items.map((i) => [i.id, i]));
  const visible = rows.filter((r) => r.diffStatus !== "OUT_OF_SCOPE").slice(0, 9);

  return (
    <section className="bg-ink py-20 text-white md:py-28">
      <div className="gutter grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-4">
          <Eyebrow tone="dark">Policy diff-checker</Eyebrow>
          <h2 className="text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
            Seperti git diff, tapi untuk APBDes.
          </h2>
          <p className="max-w-md leading-relaxed text-white/70">
            {def.region.name} {def.year}: sistem mencocokkan usulan walau nama proyeknya ditulis berbeda, lalu menandai mana yang direalisasi, dipangkas,
            dicoret, atau disisipkan.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Skor Kepatuhan</p>
              <p className="num mt-2 text-4xl font-bold text-sky-300">{formatPct(summary.alignmentScore)}</p>
              <p className="mt-1 text-xs text-white/55">{summary.topRealized} dari {summary.topCount} prioritas teratas masuk</p>
            </div>
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Proyek sisipan</p>
              <p className="num mt-2 text-4xl font-bold text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
              <p className="mt-1 text-xs text-white/55">{summary.counts.INJECTED} kegiatan tanpa usulan warga</p>
            </div>
          </div>
          <ButtonLink href="/c/sukamaju-2026/diff" variant="sky" size="lg" className="mt-2 self-start">
            Buka perbandingan lengkap <ArrowUpRight className="size-4" />
          </ButtonLink>
        </div>

        <div className="overflow-hidden rounded-[24px] bg-white text-ink ring-1 ring-white/10 lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 font-mono text-xs text-muted">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-scarlet" />
              <span className="size-2.5 rounded-full bg-warn" />
              <span className="size-2.5 rounded-full bg-ok" />
              <span className="ml-2">v1/usulan-musrenbang ⟷ v2/apbdes-final.csv</span>
            </span>
            <span className="hidden sm:inline">
              {Object.entries(summary.counts)
                .filter(([, n]) => n > 0)
                .map(([k, n]) => `${n} ${DIFF_STATUS_LABELS[k as keyof typeof DIFF_STATUS_LABELS].toLowerCase()}`)
                .join(" · ")}
            </span>
          </div>
          <div className="divide-y divide-line">
            {visible.map((r, i) => {
              const v1 = r.v1Id ? byV1.get(r.v1Id) : null;
              const v2 = r.v2Id ? byV2.get(r.v2Id) : null;
              return (
                <div key={i} className="grid grid-cols-[2.25rem_1fr] items-center gap-x-3 gap-y-2 px-5 py-3.5 text-sm md:grid-cols-[2.25rem_1fr_9.5rem_1fr_5.5rem]">
                  <span className={cx("num font-mono text-xs", v1 ? "text-muted" : "text-inject")}>{v1 ? `#${v1.rankOrder}` : "+"}</span>
                  <div className={cx("min-w-0", !v1 && "text-muted/60")}>
                    {v1 ? (
                      <>
                        <p className="truncate font-semibold">{v1.title}</p>
                        <p className="num text-xs text-muted">{formatRupiah(v1.estBudget)} · {v1.qvTotalVotes} suara</p>
                      </>
                    ) : (
                      <p className="text-xs italic">tidak ada di usulan warga</p>
                    )}
                  </div>
                  <div className="col-start-2 md:col-start-auto">
                    <StatusChip status={r.diffStatus} deltaPct={r.deltaPct} />
                  </div>
                  <div className={cx("col-start-2 min-w-0 md:col-start-auto", !v2 && "text-muted/60")}>
                    {v2 ? (
                      <>
                        <p className="truncate font-medium">{v2.title}</p>
                        <p className="num text-xs text-muted">{formatRupiah(v2.finalBudget)}</p>
                      </>
                    ) : (
                      <p className="text-xs italic">tidak ada di APBDes final</p>
                    )}
                  </div>
                  <span className={cx("num col-start-2 text-xs font-semibold md:col-start-auto md:text-right", DIFF_STYLE[r.diffStatus].text)}>
                    {r.deltaPct !== null ? formatSignedPct(r.deltaPct) : r.diffStatus === "DROPPED" ? "−100%" : "baru"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------- studi kasus */

export function CaseStudiesSection() {
  const slugs: CaseSlug[] = ["sukamaju-2026", "tembalang-2026", "wanasari-2026"];
  return (
    <section id="studi-kasus" className="gutter scroll-mt-6 py-20 md:py-28">
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <SectionTitle
          eyebrow="Sandbox 1-klik"
          title="Tiga desa, tiga cerita anggaran."
          desc="Juri bisa mencoba semua fitur dalam hitungan detik tanpa registrasi. Pilih studi kasus, pilih peran, dan seluruh siklus langsung siap."
          className="max-w-3xl"
        />
      </div>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {slugs.map((slug) => {
          const { def, summary } = caseSnapshot(slug);
          return (
            <Link key={slug} href={`/sandbox?kasus=${slug}`} className="group flex flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-soft transition hover:-translate-y-1 hover:shadow-lift">
              <div className="relative aspect-[16/10] overflow-hidden">
                <Image src={CASE_PHOTOS[slug]!} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" />
                <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold backdrop-blur">{def.badge}</span>
                <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between text-white">
                  <div>
                    <p className="text-xs text-white/75">
                      {def.region.district}, {def.region.regency}
                    </p>
                    <p className="text-xl font-bold tracking-tight">{def.region.name}</p>
                  </div>
                  <p className="num text-right">
                    <span className="block text-[11px] text-white/75">Skor</span>
                    <span className="text-2xl font-bold">{formatPct(summary.alignmentScore)}</span>
                  </p>
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-4 p-6">
                <p className="text-[15px] leading-relaxed text-ink-soft">{def.summary}</p>
                <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-sm">
                  <span className="num text-muted">
                    {def.proposalsV1.length} usulan · {def.simulatedBallotCount} KK memilih
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-scarlet">
                    Coba <ArrowUpRight className="size-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- peran */

const ROLES = [
  {
    name: "Warga",
    who: "Perwakilan 1 KK, masuk dengan token dari panitia RT/RW.",
    can: ["Memberi suara QV", "Melihat peringkat & diff", "Meminta klarifikasi"],
    icon: UsersRound,
  },
  {
    name: "Publik & Auditor",
    who: "Masyarakat umum. Auditor adalah BPD atau pendamping desa.",
    can: ["Melihat semua hasil", "Mengonfirmasi pencocokan meragukan", "Verifikasi QR laporan"],
    icon: ShieldCheck,
  },
  {
    name: "Perangkat Desa",
    who: "Staf perencanaan desa yang menyusun dokumen anggaran.",
    can: ["Mengelola usulan saat DRAFT", "Mengunggah APBDes final", "Mengisi alasan resmi"],
    icon: Landmark,
  },
  {
    name: "Admin",
    who: "Pengelola Sandira di desa.",
    can: ["Membuat & membuka siklus", "Mengunci Commit V1", "Menerbitkan Berita Acara"],
    icon: Fingerprint,
  },
];

export function RolesSection() {
  return (
    <section className="border-t border-line bg-white py-20 md:py-28">
      <div className="gutter">
        <SectionTitle
          eyebrow="Empat peran"
          title="Setiap orang hanya memegang kunci miliknya."
          desc="Hak akses diperiksa di server untuk setiap aksi. Perangkat desa sengaja tidak bisa mengonfirmasi pencocokan karena merekalah pihak yang diaudit."
          className="max-w-3xl"
        />
        <div className="mt-12 grid gap-px overflow-hidden rounded-[28px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map((r) => {
            const Icon = r.icon;
            return (
              <div key={r.name} className="flex flex-col gap-5 bg-white p-6 md:p-8">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                  <Icon className="size-6" strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-xl font-bold tracking-tight">{r.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{r.who}</p>
                </div>
                <ul className="mt-auto flex flex-col gap-2 border-t border-line pt-5 text-sm">
                  {r.can.map((c) => (
                    <li key={c} className="flex items-center gap-2.5">
                      <Check className="size-4 text-sky" strokeWidth={2.5} /> {c}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------- verifikasi */

export function VerifySection() {
  const chain = [
    { seq: 4, action: "V1_LOCKED", hash: "9f2c41ab…7e10d2", label: "Commit V1 dikunci" },
    { seq: 7, action: "REASON_SET", hash: "c04be917…a3f9c8", label: "Alasan resmi diisi" },
    { seq: 9, action: "REPORT_GENERATED", hash: "5d1e0c72…bb4a61", label: "Berita Acara terbit" },
  ];
  return (
    <section id="verifikasi" className="relative isolate scroll-mt-6 overflow-hidden">
      <Image src={PHOTOS.rsNusantara} alt="" fill sizes="100vw" className="-z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(11_31_51/0.92)_0%,rgb(11_31_51/0.78)_45%,rgb(19_90_133/0.35)_100%)]" />
      <div className="gutter grid min-h-[640px] grid-cols-1 items-center gap-12 py-20 text-white md:py-28 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Eyebrow tone="dark">Integritas data</Eyebrow>
          <h2 className="mt-5 text-[clamp(2rem,4.6vw,4rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
            Setiap perubahan meninggalkan jejak yang bisa dicek.
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              { icon: Link2, t: "Jejak audit berantai hash", d: "Tiap entri memuat hash entri sebelumnya. Ubah satu, rantainya putus." },
              { icon: Lock, t: "Commit V1 permanen", d: "Data voting yang dikunci terdeteksi bila diutak-atik." },
              { icon: QrCode, t: "Berita Acara ber-QR", d: "Pindai QR untuk memastikan laporan asli dan utuh." },
              { icon: ShieldCheck, t: "Tanpa AI eksternal", d: "Semua perhitungan berjalan di server sendiri." },
            ].map(({ icon: Icon, t, d }) => (
              <li key={t} className="rounded-2xl bg-white/[0.07] p-5 ring-1 ring-white/15 backdrop-blur-sm">
                <Icon className="size-5 text-sky-300" />
                <p className="mt-3 font-semibold">{t}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/70">{d}</p>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/verifikasi/laporan" variant="primary" size="lg">
              Verifikasi laporan <QrCode className="size-4" />
            </ButtonLink>
            <ButtonLink href="/c/sukamaju-2026/audit" variant="light" size="lg">
              Lihat jejak audit
            </ButtonLink>
          </div>
        </div>
        <div className="flex flex-col gap-0 lg:col-span-5 lg:col-start-8">
          {chain.map((c, i) => (
            <div key={c.seq} className="flex flex-col items-stretch">
              <div className="rounded-2xl bg-white p-5 text-ink shadow-lift">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-muted">#{c.seq} · {c.action}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-ok-50 px-2 py-0.5 text-[11px] font-semibold text-ok">
                    <Check className="size-3" strokeWidth={3} /> utuh
                  </span>
                </div>
                <p className="mt-2 font-semibold">{c.label}</p>
                <p className="mt-1 font-mono text-xs text-sky-700">hash {c.hash}</p>
              </div>
              {i < chain.length - 1 ? (
                <div className="relative flex h-10 items-center justify-center">
                  <span className="h-full w-px bg-white/40" />
                  <span className="absolute left-1/2 ml-3 font-mono text-[10px] text-white/70">prev_hash ↓</span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- ajakan */

export function CtaSection() {
  return (
    <section className="gutter py-20 md:py-28">
      <Card className="relative overflow-clip border-0 bg-sky p-8 text-white md:p-14">
        <div className="pointer-events-none absolute -top-24 -right-24 size-[420px] rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-[320px] rounded-full bg-sky-600/40" />
        <div className="relative grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <p className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-bold tracking-[0.14em] text-sky-800 uppercase">Siap dicoba juri dalam 10 detik</p>
            <h2 className="mt-4 max-w-3xl text-[clamp(2rem,4.6vw,4rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
              Masuk sebagai warga, perangkat desa, auditor, atau admin.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/sandbox" variant="primary" size="lg">
              Mulai sandbox <ArrowUpRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="/masuk" variant="outline" size="lg">
              Masuk dengan akun
            </ButtonLink>
          </div>
        </div>
      </Card>
    </section>
  );
}
