import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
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
import { AERIAL_VIDEO, ALUR_PHOTOS, CASE_PHOTOS, DESA_PHOTOS } from "@/lib/media";
import { OWN_VILLAGE_PATH } from "@/lib/demo";
import { getAppBaseUrl } from "@/lib/env";
import { caseSnapshot, type CaseSlug } from "@/lib/case-snapshot";
import { formatPct, formatRupiah, formatRupiahShort } from "@/lib/format";
import { DemoLabel } from "@/components/demo-label";
import { ButtonLink, Card, Eyebrow, SectionCurve, SectionTitle, cx } from "@/components/ui";
import { DemoVideo } from "./demo-video";
import { DiffSimulation, type SimulationRow } from "./diff-simulation";
import { QvPlayground } from "./qv-playground";
import { RecordStack, type StackCard } from "./record-stack";
import { RolesScroller } from "./roles-scroller";

/* ------------------------------------------------------------- tentang */

export function AboutSection() {
  return (
    <section id="tentang" className="gutter scroll-mt-6 py-16 md:py-20 flex flex-col items-center justify-center md:min-h-svh">
      <div className="flex justify-center">
        <Eyebrow>Mengapa Sandira</Eyebrow>
      </div>
      {/* Selebar mungkin, tetapi seluruh video (16:9) tetap muat dalam satu layar bersama labelnya. */}
      <DemoVideo
        className="mt-6 max-w-[min(72rem,calc((100svh-12rem)*16/9))] md:mt-8"
        sizes="(min-width: 1280px) 72rem, 100vw"
      />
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
    photo: DESA_PHOTOS.musyawarahWarga,
    icon: Building2,
  },
  {
    code: "TAHAP 2",
    title: "Warga memilih yang terpenting",
    desc: "Setiap keluarga membagi 100 poin suara ke usulan yang paling dibutuhkan. Urutan prioritas langsung terlihat.",
    actor: "Warga",
    photo: ALUR_PHOTOS.tahap2PilihPrioritas,
    icon: Vote,
  },
  {
    code: "TAHAP 3",
    title: "Hasil suara warga dikunci",
    desc: "Urutan pilihan warga disegel secara permanen sehingga tidak ada siapa pun yang bisa mengubahnya.",
    actor: "Pengurus Desa",
    photo: ALUR_PHOTOS.tahap3CatatHasil,
    icon: Lock,
  },
  {
    code: "TAHAP 4",
    title: "Dibandingkan dengan anggaran akhir",
    desc: "Saat anggaran desa selesai disusun, sistem langsung menunjukkan usulan mana yang disetujui, berubah biaya, atau dicoret.",
    actor: "Perangkat Desa",
    photo: ALUR_PHOTOS.tahap4CekDokumen,
    icon: GitCompareArrows,
  },
  {
    code: "TAHAP 5",
    title: "Laporan resmi & alasan terbuka",
    desc: "Setiap usulan yang dicoret atau berubah biaya wajib diberi alasan tertulis, lalu diumumkan dalam laporan resmi ber-QR.",
    actor: "Pengurus Desa",
    photo: ALUR_PHOTOS.tahap5PengumumanResmi,
    icon: FileCheck2,
  },
];

/**
 * Daftar tahap bertumpuk: setiap tahap menempel di bawah judul tahap sebelumnya,
 * lalu tahap berikutnya naik menutup isinya hingga tersisa tumpukan judul 01–05.
 * Murni CSS `sticky`; nonaktif pada layar pendek dan `prefers-reduced-motion`. Di HP tiap tahap lebih pendek
 * supaya bagian ini tidak menghabiskan empat layar.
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
              style={{ ["--stick" as string]: `calc(var(--bar) * ${i})` }}
              className="gutter relative isolate flex min-h-[21rem] flex-col overflow-hidden border-t border-white/20 bg-ink text-white last:pb-8 md:min-h-[calc(100svh-var(--bar)*4)] motion-safe:[@media(min-height:600px)]:sticky motion-safe:[@media(min-height:600px)]:top-[var(--stick)] md:last:pb-12"
            >
              <Image src={step.photo} alt="" fill loading="eager" sizes="100vw" className="-z-20 object-cover" />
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
    <section id="fitur" className="gutter scroll-mt-6 flex flex-col justify-center gap-7 py-14 md:min-h-svh md:gap-10 md:py-20">
      <div className="grid grid-cols-1 items-end gap-6 md:gap-8 lg:grid-cols-12">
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
          ].map((t, i) => (
            // dua butir di tengah sudah terlihat langsung dari papan di bawahnya, jadi di HP cukup butir pertama & terakhir
            <li key={t} className={cx("flex items-start gap-3", (i === 1 || i === 2) && "max-md:hidden")}>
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

/** Di HP hanya sebanyak ini baris teratas yang tampil; sisanya lewat tautan ke perbandingan lengkap. */
const MOBILE_ROWS = 5;

export function DiffPreviewSection() {
  const { proposals, items, rows, summary } = caseSnapshot("sukamaju-2026");
  const byV1 = new Map(proposals.map((p) => [p.id, p]));
  const byV2 = new Map(items.map((i) => [i.id, i]));
  const simulation = rows
    .filter((r) => r.diffStatus !== "OUT_OF_SCOPE")
    .slice(0, 9)
    .map((r, i): SimulationRow => {
      const v1 = r.v1Id ? byV1.get(r.v1Id) : null;
      const v2 = r.v2Id ? byV2.get(r.v2Id) : null;
      return {
        id: r.v1Id ?? r.v2Id ?? String(i),
        status: r.diffStatus,
        deltaPct: r.deltaPct,
        v1: v1 ? { title: v1.title, budget: v1.estBudget, votes: v1.qvTotalVotes, startIndex: proposals.indexOf(v1) } : null,
        v2: v2 ? { title: v2.title, budget: v2.finalBudget } : null,
      };
    });

  return (
    <section className="relative flex flex-col justify-center bg-ink pt-24 pb-14 text-white md:min-h-svh md:pt-40 md:pb-28">
      <SectionCurve edge="top" shape="wave" className="text-cloud" />
      <div className="gutter grid grid-cols-1 gap-7 md:gap-10 lg:grid-cols-12">
        <div className="flex flex-col gap-5 md:gap-6 lg:col-span-4">
          <Eyebrow tone="dark">Perbandingan terbuka</Eyebrow>
          <h2 className="text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">
            Terlihat jelas mana usulan yang masuk dan mana yang dicoret.
          </h2>
          <div className="grid grid-cols-2 gap-3 md:mt-2">
            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 md:p-5">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Usulan Terwujud</p>
              <p className="num mt-1.5 text-[1.7rem] leading-tight font-bold whitespace-nowrap text-sky-300 md:mt-2 md:text-4xl md:leading-10">{formatPct(summary.alignmentScore)}</p>
              <p className="mt-1 text-xs text-white/55">Berbobot suara. {summary.topRealized} dari {summary.topCount} usulan teratas warga masuk anggaran</p>
            </div>
            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 md:p-5">
              <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Kegiatan baru</p>
              <p className="num mt-1.5 text-[1.7rem] leading-tight font-bold whitespace-nowrap text-scarlet md:mt-2 md:text-4xl md:leading-10">{formatRupiahShort(summary.injectedTotal)}</p>
              <p className="mt-1 text-xs text-white/55">{summary.counts.INJECTED} kegiatan muncul di luar usulan warga</p>
            </div>
          </div>
          <ButtonLink href="/c/sukamaju-2026/diff" variant="sky" size="lg" className="mt-2 self-start max-md:hidden">
            Lihat perbandingan lengkap <ArrowUpRight className="size-4" />
          </ButtonLink>
        </div>

        <div className="overflow-hidden rounded-[24px] bg-white text-ink ring-1 ring-white/10 lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 text-xs font-semibold text-muted md:px-5 md:py-3.5">
            <span className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full bg-scarlet" />
              <span className="size-2.5 shrink-0 rounded-full bg-warn" />
              <span className="size-2.5 shrink-0 rounded-full bg-ok" />
              <span className="ml-2">
                <span className="max-sm:hidden">Daftar </span>Usulan Warga ⟷ Anggaran <span className="max-sm:hidden">Akhir </span>Desa
              </span>
            </span>
            <span className="hidden sm:inline">
              {Object.entries(summary.counts)
                .filter(([, n]) => n > 0)
                .map(([k, n]) => `${n} ${DIFF_STATUS_LABELS[k as keyof typeof DIFF_STATUS_LABELS].toLowerCase()}`)
                .join(" · ")}
            </span>
          </div>
          <DiffSimulation rows={simulation} mobileRows={MOBILE_ROWS} />
          <Link
            href="/c/sukamaju-2026/diff"
            className="relative flex min-h-12 items-center justify-center gap-1.5 bg-cloud px-4 py-3 text-sm font-semibold text-sky-700 md:hidden"
          >
            Lihat {simulation.length - MOBILE_ROWS} usulan lainnya <ArrowUpRight className="size-4" />
          </Link>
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
    <section id="studi-kasus" className="gutter relative scroll-mt-6 flex flex-col justify-center bg-ink py-14 text-white md:py-20 lg:min-h-svh">
      <SectionTitle
        align="center"
        tone="dark"
        eyebrow="Coba simulasi langsung"
        title="Tiga contoh desa, tiga cerita anggaran."
        className="max-w-3xl"
      />
      <DemoLabel className="mx-auto mt-5 text-sm text-white/85" />
      {/* HP dan tablet: digeser ke samping, kartu berikutnya mengintip di tepi. Mulai lg: tiga kolom. */}
      <div className="no-scrollbar -mx-5 mt-7 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 md:-mx-8 md:mt-10 md:scroll-px-8 md:px-8 lg:mx-0 lg:grid lg:snap-none lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0">
        {slugs.map((slug) => {
          const { def, summary } = caseSnapshot(slug);
          return (
            <Link key={slug} href={`/sandbox?kasus=${slug}`} className="group flex w-[82%] max-w-sm shrink-0 snap-start flex-col overflow-hidden rounded-[24px] bg-white text-ink shadow-soft md:rounded-[28px] lg:w-auto lg:max-w-none transition hover:-translate-y-1 hover:shadow-lift">
              <div className="relative h-44 overflow-hidden md:h-52 lg:h-[clamp(200px,30svh,340px)]">
                <Image src={CASE_PHOTOS[slug]!} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/55 to-transparent" />
                <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold">{def.badge}</span>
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
              <div className="flex flex-1 flex-col gap-4 p-5 md:p-6">
                <p className="text-sm md:text-base leading-relaxed text-ink-soft">{def.summary}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line pt-4 text-sm">
                  <span className="num text-muted max-md:text-xs max-md:whitespace-nowrap">
                    {def.proposalsV1.length} usulan · {def.simulatedBallotCount} KK<span className="max-md:hidden"> memilih</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap text-scarlet">
                    <span>
                      Coba<span className="max-md:hidden"> sekarang</span>
                    </span>
                    <ArrowUpRight className="size-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
    photo: DESA_PHOTOS.musyawarahWarga,
  },
  {
    name: "Masyarakat & BPD",
    who: "Semua warga bisa memantau. Pengawas BPD memeriksa kegiatan yang namanya mirip.",
    can: ["Melihat semua hasil secara terbuka", "Memastikan kecocokan nama kegiatan", "Mengecek keaslian laporan ber-QR"],
    icon: ShieldCheck,
    photo: DESA_PHOTOS.gotongRoyongWarga,
  },
  {
    name: "Perangkat Desa",
    who: "Petugas kantor desa yang mencatat usulan musyawarah dan mengunggah anggaran.",
    can: ["Mencatat daftar usulan awal", "Mengunggah dokumen anggaran akhir", "Menulis alasan jika ada perubahan"],
    icon: Landmark,
    photo: DESA_PHOTOS.perawatanSaluran,
  },
  {
    name: "Pengurus Utama",
    who: "Pengelola sistem musyawarah anggaran di desa.",
    can: ["Membuka waktu pemilihan warga", "Mengunci hasil suara warga", "Mengumumkan laporan Berita Acara"],
    icon: Fingerprint,
    photo: DESA_PHOTOS.pengurusDesa,
  },
];

/** Layar berhenti lalu kartu peran menumpuk satu per satu di atas video udara IKN (lihat RolesScroller). */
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
          <p className="max-w-md text-base leading-relaxed text-white/90 md:text-lg">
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
          <p className="mt-2 group-data-[pinned=true]/track:min-h-[4.875em] sm:min-h-[4.875em] text-base leading-relaxed text-muted">{role.who}</p>
        </div>
        <ul className="flex flex-col gap-2.5 border-t border-line pt-5 text-base">
          {role.can.map((c) => (
            <li key={c} className="flex items-start gap-2.5">
              <Check className="mt-1 size-4 shrink-0 text-sky" strokeWidth={2.5} /> {c}
            </li>
          ))}
        </ul>
      </div>
      {/* foto disembunyikan di layar pendek agar kartu tetap muat, dan di HP saat kartu tampil sebagai daftar biasa */}
      <div className="relative h-32 shrink-0 group-data-[pinned=false]/track:max-sm:hidden md:h-44 group-data-[compact=true]/track:hidden">
        <Image src={role.photo} alt="" fill loading="eager" sizes="(min-width: 768px) 32rem, 86vw" className="object-cover" />
      </div>
    </article>
  );
}

/* --------------------------------------------------------- verifikasi */

/** Kode QR halaman cek laporan sebagai satu path SVG, dibuat di server: tanpa gambar dan tanpa pustaka QR di browser. */
function verifyQr() {
  const { modules } = QRCode.create(`${getAppBaseUrl()}/verifikasi/laporan`, { errorCorrectionLevel: "M" });
  let d = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (!modules.get(y, x)) continue;
      const from = x;
      while (x + 1 < modules.size && modules.get(y, x + 1)) x++;
      d += `M${from} ${y}h${x - from + 1}v1H${from}z`;
    }
  }
  return { d, size: modules.size };
}

const PROOF_POINTS = [
  { icon: Link2, t: "Catatan saling mengunci", d: "Setiap catatan baru mengikat catatan sebelumnya. Jika satu angka diubah, segel langsung rusak." },
  { icon: Lock, t: "Hasil suara warga tersegel", d: "Begitu pemilihan selesai dikunci, urutan usulan warga tidak dapat diubah lagi." },
  { icon: QrCode, t: "Laporan cetak ber-QR", d: "Arahkan kamera HP ke kode QR di kertas laporan untuk mengecek keasliannya." },
  { icon: ShieldCheck, t: "Privasi keluarga terjaga", d: "Sistem sama sekali tidak meminta atau menyimpan NIK maupun nomor Kartu Keluarga." },
];

export function VerifySection() {
  const { proposals, items, rows, summary } = caseSnapshot("sukamaju-2026");
  const changed = rows.find((r) => r.diffStatus === "MODIFIED");
  const before = proposals.find((p) => p.id === changed?.v1Id);
  const after = items.find((i) => i.id === changed?.v2Id);
  const qr = verifyQr();
  const badge = (
    <span className="inline-flex items-center gap-1 rounded-full bg-ok-50 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-ok">
      <Check className="size-3" strokeWidth={3} /> asli &amp; aman
    </span>
  );
  const seal = (hash: string) => (
    <p className="text-xs whitespace-nowrap text-muted">
      <span className="max-sm:hidden">Kode segel</span>
      <span className="sm:hidden">Segel</span> <span className="font-mono text-sky-700">{hash}</span>
    </p>
  );
  const cards: StackCard[] = [
    {
      seq: 4,
      title: "Hasil suara warga dikunci",
      badge,
      footer: seal("9f2c41ab…7e10d2"),
      body: (
        <>
          <p className="text-sm text-muted">Tiga pilihan teratas warga</p>
          <ol className="mt-1 divide-y divide-line">
            {proposals.slice(0, 3).map((p, i) => (
              <li key={p.id} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-2 py-2.5 text-sm sm:py-3 sm:text-base">
                <span className="num font-bold text-sky-700">{i + 1}</span>
                <span className="font-semibold">{p.title}</span>
                <span className="num whitespace-nowrap text-muted">{p.qvTotalVotes} suara</span>
              </li>
            ))}
          </ol>
        </>
      ),
    },
    {
      seq: 7,
      title: "Alasan perubahan anggaran diisi",
      badge,
      footer: seal("c04be917…a3f9c8"),
      body: (
        <>
          <p className="text-sm text-muted">{before?.title}</p>
          <p className="num mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-bold tracking-tight">
            <span className="text-lg text-muted line-through">
              <span className="sr-only">dari </span>
              {formatRupiah(before?.estBudget)}
            </span>
            <ArrowRight aria-hidden className="size-5 text-sky-700" />
            <span className="text-2xl sm:text-3xl">
              <span className="sr-only">menjadi </span>
              {formatRupiah(after?.finalBudget)}
            </span>
          </p>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft sm:text-base sm:leading-relaxed">
            Biaya yang berubah wajib diberi alasan tertulis. Alasannya ikut tersegel di catatan ini.
          </p>
        </>
      ),
    },
    {
      seq: 9,
      title: "Laporan Berita Acara resmi terbit",
      badge,
      footer: seal("5d1e0c72…bb4a61"),
      body: (
        <>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:gap-x-9 sm:text-base">
            {(["MATCHED", "MODIFIED", "DROPPED", "INJECTED"] as const).map((status) => (
              <div key={status} className="flex gap-3 max-sm:flex-row-reverse max-sm:justify-end max-sm:gap-2 sm:justify-between">
                <dt className="text-muted">{DIFF_STATUS_LABELS[status]}</dt>
                <dd className="num font-semibold whitespace-nowrap">
                  {summary.counts[status]}<span className="max-sm:sr-only"> {status === "INJECTED" ? "kegiatan" : "usulan"}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex items-center gap-4 sm:gap-6">
            <svg role="img" aria-label="Kode QR halaman cek keaslian laporan" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" className="size-22 shrink-0 sm:size-32">
              <path d={qr.d} fill="currentColor" />
            </svg>
            <div>
              <p className="font-semibold sm:text-lg sm:leading-snug">Arahkan kamera HP ke kode ini</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">Halaman cek keaslian laporan langsung terbuka.</p>
            </div>
          </div>
        </>
      ),
    },
  ];
  return (
    // overflow-x-clip: kartu yang bergeser keluar tidak melebarkan halaman.
    <section id="verifikasi" className="relative isolate scroll-mt-6 overflow-x-clip bg-ink">
      <Image src={DESA_PHOTOS.arsipCatatan} alt="" fill sizes="100vw" className="-z-10 object-cover" />
      <div className="absolute inset-0 -z-10 bg-ink/75" />
      {/* Lanjutan gradasi dari video "Pembagian tugas" di atasnya: mulai dari ink yang sama lalu membuka ke foto. */}
      <div aria-hidden className="fade-ink-down absolute inset-x-0 top-0 -z-10 h-[45svh]" />
      <SectionCurve edge="bottom" shape="wave" className="text-cloud" />
      <div className="gutter grid grid-cols-1 items-center gap-10 py-20 text-white md:py-28 lg:min-h-svh lg:grid-cols-12 lg:gap-12 lg:pt-16 lg:pb-28">
        <div className="lg:col-span-6">
          <Eyebrow tone="dark">Keamanan catatan</Eyebrow>
          <h2 className="mt-4 text-[clamp(2rem,3.5vw,3.5rem)] leading-[1.06] font-bold tracking-[-0.035em] text-balance">
            Setiap perubahan tercatat rapi dan tidak bisa diubah diam-diam.
          </h2>
          {/* HP: satu panel berisi empat baris; mulai sm: dua kolom tanpa kotak */}
          <ul className="mt-6 grid divide-y divide-white/15 rounded-2xl bg-white/[0.07] px-4 ring-1 ring-white/15 sm:mt-8 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-7 sm:divide-y-0 sm:bg-transparent sm:px-0 sm:ring-0">
            {PROOF_POINTS.map(({ icon: Icon, t, d }) => (
              <li key={t} className="grid grid-cols-[1.25rem_1fr] content-start gap-x-3 py-3.5 sm:gap-x-2.5 sm:py-0">
                <Icon className="mt-0.5 size-5 text-sky-300 max-sm:row-span-2" />
                <p className="font-semibold">{t}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-white/80 sm:col-span-2 sm:mt-1.5">{d}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
            <ButtonLink href="/verifikasi/laporan" variant="primary" size="lg">
              Cek keaslian laporan <QrCode className="size-4" />
            </ButtonLink>
            <ButtonLink href={`${OWN_VILLAGE_PATH}/audit`} variant="light" size="lg">
              Lihat riwayat perubahan
            </ButtonLink>
          </div>
        </div>
        <div className="w-full max-w-[40rem] max-lg:mx-auto lg:col-span-6 lg:justify-self-end">
          <RecordStack cards={cards} />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- ajakan */

export function CtaSection() {
  return (
    <section className="gutter flex flex-col justify-center py-12 md:min-h-svh md:py-20">
      <Card className="relative flex flex-col md:min-h-[70svh] justify-end overflow-clip border-0 bg-sky px-6 py-10 text-white md:p-14 lg:p-20">
        <div className="pointer-events-none absolute -top-32 -right-32 size-[560px] rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 size-[440px] rounded-full bg-sky-600/40" />
        <div className="relative grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-white/90 uppercase">Langsung coba tanpa daftar akun</p>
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
