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
import { AERIAL_VIDEO, CASE_PHOTOS, PHOTOS } from "@/lib/media";
import { caseSnapshot, type CaseSlug } from "@/lib/case-snapshot";
import { formatPct, formatRupiah, formatRupiahShort, formatSignedPct } from "@/lib/format";
import { ButtonLink, Card, DIFF_STYLE, Eyebrow, SectionCurve, SectionTitle, StatusChip, cx } from "@/components/ui";
import { QvPlayground } from "./qv-playground";
import { RolesScroller } from "./roles-scroller";

/* ------------------------------------------------------------- tentang */

export function AboutSection() {
  const stats = [
    { value: "100", unit: "poin", label: "Jatah suara tiap keluarga (1 KK)" },
    { value: "Terkunci", unit: "", label: "Hasil suara disegel, tak bisa diubah" },
    { value: "Terbuka", unit: "", label: "Semua perubahan anggaran terlihat" },
    { value: "Aman", unit: "", label: "Tanpa menyimpan NIK / nomor KK" },
  ];
  return (
    <section id="tentang" className="gutter scroll-mt-6 py-16 md:py-20 flex min-h-svh flex-col justify-center">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <SectionTitle
            eyebrow="Mengapa Sandira"
            title={<>Usulan warga di musyawarah sering hilang saat anggaran desa disahkan.</>}
          />
          <dl className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="flex min-w-0 flex-col gap-2 bg-white p-5 md:p-6 lg:py-8">
                <dt className="order-2 text-sm leading-snug text-muted">{s.label}</dt>
                <dd className="num order-1 text-[clamp(1.35rem,2vw,2.5rem)] font-bold tracking-tight whitespace-nowrap">
                  {s.value}
                  {s.unit ? <span className="ml-1 text-base font-semibold text-muted">{s.unit}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <figure className="relative min-h-[420px] overflow-hidden rounded-[28px] lg:col-span-5 lg:min-h-[62svh]">
          <Image src={PHOTOS.pemungutanSuara} alt="Warga memasukkan surat suara di Nusantara" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
          <figcaption className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/70 uppercase">1 Keluarga = 1 Hak Suara</p>
            <p className="mt-2 max-w-sm text-lg leading-snug font-semibold">
              Warga memilih memakai kartu kode dari ketua RT/RW tanpa perlu memasukkan NIK atau data pribadi.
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
    code: "TAHAP 1",
    title: "Usulan warga dicatat",
    desc: "Perangkat desa memasukkan semua usulan hasil rembuk warga beserta lokasi dan perkiraan biayanya.",
    actor: "Perangkat Desa",
    photo: PHOTOS.kemenko,
    icon: Building2,
  },
  {
    code: "TAHAP 2",
    title: "Warga memilih yang terpenting",
    desc: "Setiap keluarga membagi 100 poin suara ke usulan yang paling dibutuhkan. Urutan prioritas langsung terlihat.",
    actor: "Warga",
    photo: PHOTOS.pemungutanSuara,
    icon: Vote,
  },
  {
    code: "TAHAP 3",
    title: "Hasil suara warga dikunci",
    desc: "Urutan pilihan warga disegel secara permanen sehingga tidak ada siapa pun yang bisa mengubahnya.",
    actor: "Pengurus Desa",
    photo: PHOTOS.istanaGaruda,
    icon: Lock,
  },
  {
    code: "TAHAP 4",
    title: "Dibandingkan dengan anggaran akhir",
    desc: "Saat anggaran desa selesai disusun, sistem langsung menunjukkan usulan mana yang disetujui, berubah biaya, atau dicoret.",
    actor: "Perangkat Desa",
    photo: PHOTOS.kawasanInti,
    icon: GitCompareArrows,
  },
  {
    code: "TAHAP 5",
    title: "Laporan resmi & alasan terbuka",
    desc: "Setiap usulan yang dicoret atau berubah biaya wajib diberi alasan tertulis, lalu diumumkan dalam laporan resmi ber-QR.",
    actor: "Pengurus Desa",
    photo: PHOTOS.plazaSeremoni,
    icon: FileCheck2,
  },
];

/**
 * Daftar tahap bertumpuk: setiap tahap menempel di bawah judul tahap sebelumnya,
 * lalu tahap berikutnya naik menutup isinya hingga tersisa tumpukan judul 01–05.
 * Murni CSS `sticky`; nonaktif pada layar pendek dan `prefers-reduced-motion`.
 */
export function FlowSection() {
  return (
    <section id="alur" className="relative scroll-mt-6 pt-16 md:pt-20">
      <div className="gutter flex flex-col items-center gap-8">
        <SectionTitle
          align="center"
          eyebrow="Cara kerja"
          title={<>Lima tahap berurutan yang <span className="text-sky">mudah diawasi semua warga.</span></>}
          className="max-w-3xl"
        />
        <ButtonLink href="/sandbox" variant="dark" size="lg">
          Coba simulasinya <ArrowRight className="size-4" />
        </ButtonLink>
      </div>
      <ol className="mt-12 [--bar:3.5rem] md:mt-16 md:[--bar:4.5rem]">
        {FLOW.map((step, i) => {
          const Icon = step.icon;
          return (
            <li
              key={step.code}
              style={{ top: `calc(var(--bar) * ${i})` }}
              className="gutter relative isolate flex min-h-[calc(100svh-var(--bar)*4)] flex-col overflow-hidden border-t border-white/20 bg-ink text-white last:pb-8 motion-safe:[@media(min-height:600px)]:sticky md:last:pb-12"
            >
              <Image src={step.photo} alt="" fill sizes="100vw" className="-z-20 object-cover" />
              {/* peneduh: gelap di baris judul dan sisi teks agar tulisan selalu terbaca di atas foto */}
              <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-ink/90 via-ink/55 to-ink/30 md:bg-linear-to-r md:from-ink/85 md:via-ink/55 md:to-ink/10" />
              <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[calc(var(--bar)*2)] bg-linear-to-b from-ink/85 via-ink/60 to-transparent" />
              <div className="flex h-[var(--bar)] shrink-0 items-center gap-4 md:grid md:grid-cols-12 md:gap-6">
                <span className="num text-lg font-bold text-sky-200 md:col-span-2 md:text-3xl">0{i + 1}</span>
                <h3 className="text-lg leading-tight font-bold tracking-tight md:col-span-7 md:text-3xl">{step.title}</h3>
                <span className="hidden text-right font-mono text-xs tracking-[0.18em] text-white/80 md:col-span-3 md:block">{step.code}</span>
              </div>
              <div className="flex flex-1 flex-col justify-end pt-6 pb-6 md:grid md:grid-cols-12 md:gap-6 md:pb-10">
                <div className="flex flex-col items-start gap-5 md:col-span-7 md:col-start-3 md:justify-end lg:col-span-5 lg:col-start-3">
                  <p className="text-base leading-relaxed text-white md:text-xl">{step.desc}</p>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-ink">
                    <Icon className="size-4 text-sky-700" /> {step.actor}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <SectionCurve edge="bottom" className="text-cloud" />
    </section>
  );
}

/* ----------------------------------------------------------- fitur QV */

export function QvSection() {
  return (
    <section id="fitur" className="gutter scroll-mt-6 flex min-h-svh flex-col justify-center gap-10 py-16 md:py-20">
      <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SectionTitle
            eyebrow="Cara memilih yang adil"
            title={<>Tiap keluarga punya 100 poin untuk dibagikan ke usulan penting.</>}
          />
        </div>
        <ul className="flex flex-col gap-3 text-sm lg:col-span-5">
          {[
            "Makin banyak suara pada satu usulan, makin banyak poin yang dipakai supaya merata",
            "Sisa poin dan kebutuhan poin berikutnya langsung terlihat di layar",
            "Pilihan masih bebas diubah selama waktu pemilihan masih dibuka",
            "Setiap pemilih bisa mengecek sendiri bahwa suaranya tercatat",
          ].map((t) => (
            <li key={t} className="flex items-start gap-3">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-sky text-white">
                <Check className="size-3" strokeWidth={3} />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </div>
      <QvPlayground />
    </section>
  );
}

/* ---------------------------------------------------------- pratinjau diff */

export function DiffPreviewSection() {
  const { proposals, items, rows, summary } = caseSnapshot("sukamaju-2026");
  const byV1 = new Map(proposals.map((p) => [p.id, p]));
  const byV2 = new Map(items.map((i) => [i.id, i]));
  const visible = rows.filter((r) => r.diffStatus !== "OUT_OF_SCOPE").slice(0, 9);

  return (
    <section className="relative bg-ink pt-28 pb-20 text-white md:pt-40 md:pb-28 flex min-h-svh flex-col justify-center">
      <SectionCurve edge="top" shape="wave" className="text-cloud" />
      <div className="gutter grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-4">
          <Eyebrow tone="dark">Perbandingan terbuka</Eyebrow>
          <h2 className="text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
            Terlihat jelas mana usulan yang masuk dan mana yang dicoret.
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Usulan Terwujud</p>
              <p className="num mt-2 text-4xl font-bold text-sky-300">{formatPct(summary.alignmentScore)}</p>
              <p className="mt-1 text-xs text-white/55">{summary.topRealized} dari {summary.topCount} usulan teratas warga masuk anggaran</p>
            </div>
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Kegiatan baru</p>
              <p className="num mt-2 text-4xl font-bold text-scarlet">{formatRupiahShort(summary.injectedTotal)}</p>
              <p className="mt-1 text-xs text-white/55">{summary.counts.INJECTED} kegiatan muncul di luar usulan warga</p>
            </div>
          </div>
          <ButtonLink href="/c/sukamaju-2026/diff" variant="sky" size="lg" className="mt-2 self-start">
            Lihat perbandingan lengkap <ArrowUpRight className="size-4" />
          </ButtonLink>
        </div>

        <div className="overflow-hidden rounded-[24px] bg-white text-ink ring-1 ring-white/10 lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 text-xs font-semibold text-muted">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-scarlet" />
              <span className="size-2.5 rounded-full bg-warn" />
              <span className="size-2.5 rounded-full bg-ok" />
              <span className="ml-2">Daftar Usulan Warga ⟷ Anggaran Akhir Desa</span>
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
                      <p className="text-xs italic">tidak masuk anggaran akhir desa</p>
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
    // Latar ink sama dengan "Perbandingan terbuka" di atasnya; di bawahnya video "Pembagian tugas" mulai dari ink lalu memudar.
    <section id="studi-kasus" className="gutter relative scroll-mt-6 flex min-h-svh flex-col justify-center bg-ink py-16 text-white md:py-20">
      <SectionTitle
        align="center"
        tone="dark"
        eyebrow="Coba simulasi langsung"
        title="Tiga contoh desa, tiga cerita anggaran."
        className="max-w-3xl"
      />
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {slugs.map((slug) => {
          const { def, summary } = caseSnapshot(slug);
          return (
            <Link key={slug} href={`/sandbox?kasus=${slug}`} className="group flex flex-col overflow-hidden rounded-[28px] bg-white text-ink shadow-soft transition hover:-translate-y-1 hover:shadow-lift">
              <div className="relative aspect-[16/10] overflow-hidden lg:aspect-auto lg:h-[clamp(200px,30svh,340px)]">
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
                    <span className="block text-xs text-white/75">Usulan masuk</span>
                    <span className="text-2xl font-bold">{formatPct(summary.alignmentScore)}</span>
                  </p>
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-4 p-6">
                <p className="text-base leading-relaxed text-ink-soft">{def.summary}</p>
                <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-sm">
                  <span className="num text-muted">
                    {def.proposalsV1.length} usulan · {def.simulatedBallotCount} KK memilih
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-scarlet">
                    Coba sekarang <ArrowUpRight className="size-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
    who: "Perwakilan tiap keluarga (1 KK), masuk memakai kartu kode dari ketua RT/RW.",
    can: ["Memilih usulan penting", "Melihat hasil & perbandingan", "Mengirim pertanyaan ke desa"],
    icon: UsersRound,
    photo: PHOTOS.pemungutanSuara,
  },
  {
    name: "Masyarakat & BPD",
    who: "Semua warga bisa memantau. Pengawas BPD memeriksa kegiatan yang namanya mirip.",
    can: ["Melihat semua hasil secara terbuka", "Memastikan kecocokan nama kegiatan", "Mengecek keaslian laporan ber-QR"],
    icon: ShieldCheck,
    photo: PHOTOS.plazaSeremoni,
  },
  {
    name: "Perangkat Desa",
    who: "Petugas kantor desa yang mencatat usulan musyawarah dan mengunggah anggaran.",
    can: ["Mencatat daftar usulan awal", "Mengunggah dokumen anggaran akhir", "Menulis alasan jika ada perubahan"],
    icon: Landmark,
    photo: PHOTOS.kemenko,
  },
  {
    name: "Pengurus Utama",
    who: "Pengelola sistem musyawarah anggaran di desa.",
    can: ["Membuka waktu pemilihan warga", "Mengunci hasil suara warga", "Mengumumkan laporan Berita Acara"],
    icon: Fingerprint,
    photo: PHOTOS.istanaGaruda,
  },
];

/** Layar berhenti lalu kartu peran bergeser ke samping di atas video udara IKN (lihat RolesScroller). */
export function RolesSection() {
  return (
    <RolesScroller
      id="peran"
      labelledBy="peran-judul"
      wide={AERIAL_VIDEO.wide}
      tall={AERIAL_VIDEO.tall}
      intro={
        <div className="flex flex-col items-start gap-5">
          <Eyebrow tone="dark">Pembagian tugas</Eyebrow>
          <h2 id="peran-judul" className="text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
            Setiap pihak punya tugas jelas dan saling mengawasi.
          </h2>
          <p className="max-w-md text-base leading-relaxed text-white/80 md:text-lg">
            Empat peran dengan hak berbeda. Perangkat desa yang menyusun anggaran tidak bisa memeriksa pekerjaannya sendiri, jadi selalu ada pihak lain yang mengawasi.
          </p>
          <ButtonLink href="/sandbox" variant="outline" size="lg" className="mt-1">
            Coba semua peran <ArrowUpRight className="size-4" />
          </ButtonLink>
        </div>
      }
      items={ROLES.map((role, i) => (
        <RoleCard key={role.name} role={role} index={i} />
      ))}
    />
  );
}

function RoleCard({ role, index }: { role: (typeof ROLES)[number]; index: number }) {
  const Icon = role.icon;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white text-ink shadow-lift">
      <div className="flex flex-1 flex-col gap-5 p-6 md:p-7">
        <div className="flex items-center justify-between">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
            <Icon className="size-6" strokeWidth={1.75} />
          </span>
          <span className="num font-mono text-sm font-semibold text-muted">0{index + 1}</span>
        </div>
        <div>
          <h3 className="text-2xl font-bold tracking-tight">{role.name}</h3>
          {/* minimal 3 baris agar garis pembatas di semua kartu sejajar */}
          <p className="mt-2 min-h-[4.875em] text-base leading-relaxed text-muted">{role.who}</p>
        </div>
        <ul className="flex flex-col gap-2.5 border-t border-line pt-5 text-base">
          {role.can.map((c) => (
            <li key={c} className="flex items-start gap-2.5">
              <Check className="mt-1 size-4 shrink-0 text-sky" strokeWidth={2.5} /> {c}
            </li>
          ))}
        </ul>
      </div>
      {/* foto disembunyikan di layar pendek agar kartu tetap muat saat bergeser */}
      <div className="relative h-32 shrink-0 md:h-44 group-data-[compact=true]/track:hidden">
        <Image src={role.photo} alt="" fill sizes="(min-width: 768px) 32rem, 86vw" className="object-cover" />
      </div>
    </article>
  );
}

/* --------------------------------------------------------- verifikasi */

export function VerifySection() {
  const chain = [
    { seq: 4, tag: "Catatan #4", hash: "9f2c41ab…7e10d2", label: "Hasil suara warga dikunci" },
    { seq: 7, tag: "Catatan #7", hash: "c04be917…a3f9c8", label: "Alasan perubahan anggaran diisi" },
    { seq: 9, tag: "Catatan #9", hash: "5d1e0c72…bb4a61", label: "Laporan Berita Acara resmi terbit" },
  ];
  return (
    <section id="verifikasi" className="relative isolate scroll-mt-6 bg-ink">
      <Image src={PHOTOS.rsNusantara} alt="" fill sizes="100vw" className="-z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(11_31_51/0.92)_0%,rgb(11_31_51/0.78)_45%,rgb(19_90_133/0.35)_100%)]" />
      {/* Lanjutan gradasi dari video "Pembagian tugas" di atasnya: mulai dari ink yang sama lalu membuka ke foto. */}
      <div aria-hidden className="fade-ink-down absolute inset-x-0 top-0 -z-10 h-[45svh]" />
      <SectionCurve edge="bottom" shape="wave" className="text-cloud" />
      <div className="gutter grid min-h-svh grid-cols-1 items-center gap-12 py-24 text-white md:py-36 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Eyebrow tone="dark">Keamanan catatan</Eyebrow>
          <h2 className="mt-5 text-[clamp(2rem,4.6vw,4rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
            Setiap perubahan tercatat rapi dan tidak bisa diubah diam-diam.
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              { icon: Link2, t: "Catatan saling mengunci", d: "Setiap catatan baru mengikat catatan sebelumnya. Jika satu angka diubah, segel langsung rusak." },
              { icon: Lock, t: "Hasil suara warga tersegel", d: "Begitu pemilihan selesai dikunci, urutan usulan warga tidak dapat diubah lagi." },
              { icon: QrCode, t: "Laporan cetak ber-QR", d: "Arahkan kamera HP ke kode QR di kertas laporan untuk mengecek keasliannya." },
              { icon: ShieldCheck, t: "Privasi keluarga terjaga", d: "Sistem sama sekali tidak meminta atau menyimpan NIK maupun nomor Kartu Keluarga." },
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
              Cek keaslian laporan <QrCode className="size-4" />
            </ButtonLink>
            <ButtonLink href="/c/sukamaju-2026/audit" variant="light" size="lg">
              Lihat riwayat perubahan
            </ButtonLink>
          </div>
        </div>
        <div className="flex flex-col gap-0 lg:col-span-5 lg:col-start-8">
          {chain.map((c, i) => (
            <div key={c.seq} className="flex flex-col items-stretch">
              <div className="rounded-2xl bg-white p-5 text-ink shadow-lift">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted">{c.tag}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok">
                    <Check className="size-3" strokeWidth={3} /> asli &amp; aman
                  </span>
                </div>
                <p className="mt-2 font-semibold">{c.label}</p>
                <p className="mt-1 font-mono text-xs text-sky-700">Kode segel: {c.hash}</p>
              </div>
              {i < chain.length - 1 ? (
                <div className="relative flex h-10 items-center justify-center">
                  <span className="h-full w-px bg-white/40" />
                  <span className="absolute left-1/2 ml-3 text-xs text-white/75">terkunci ke catatan berikutnya ↓</span>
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
    <section className="gutter py-16 md:py-20 flex min-h-svh flex-col justify-center">
      <Card className="relative flex min-h-[70svh] flex-col justify-end overflow-clip border-0 bg-sky p-8 text-white md:p-14 lg:p-20">
        <div className="pointer-events-none absolute -top-32 -right-32 size-[560px] rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 size-[440px] rounded-full bg-sky-600/40" />
        <div className="relative grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <p className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-bold tracking-[0.14em] text-sky-800 uppercase">Langsung coba tanpa daftar akun</p>
            <h2 className="mt-5 max-w-4xl text-[clamp(2.25rem,5.6vw,5.25rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
              Coba langsung sebagai warga, perangkat desa, atau pengawas BPD.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/sandbox" variant="primary" size="lg">
              Mulai simulasi <ArrowUpRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="/masuk" variant="outline" size="lg">
              Masuk dengan kode / akun
            </ButtonLink>
          </div>
        </div>
      </Card>
    </section>
  );
}
