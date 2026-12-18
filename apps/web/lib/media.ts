/** Foto IKN di /public/images/ikn. Kredit lengkap: /public/images/ikn/CREDITS.md */
export const PHOTOS = {
  /** Hero: foto langit berawan + gedung (= frame pertama video langit hero) dan potongan gedung (alfa). */
  heroBg: "/images/ikn/hero-awan.webp",
  heroFg: "/images/ikn/hero-fg.webp",
  istanaGaruda: "/images/ikn/istana-garuda.webp",
  kawasanInti: "/images/ikn/kawasan-inti.webp",
  kemenko: "/images/ikn/kemenko-konstruksi.webp",
  pemungutanSuara: "/images/ikn/pemungutan-suara.webp",
  plazaSeremoni: "/images/ikn/plaza-seremoni.webp",
  trem: "/images/ikn/trem-otonom.webp",
} as const;

/**
 * Langit hero yang bergerak (40 detik, berulang mulus, 30 fps = seperempat kecepatan video aslinya, frame di antaranya
 * campuran dua frame bersebelahan): awan dari video tim ditempel ke langit foto gedung IKN, ukurannya sama dengan foto
 * (1672 × 1166). `tall` = potongan tengah selebar 900 px untuk layar tegak. Kredit: CREDITS.md
 */
export const HERO_VIDEO = { wide: "/videos/hero-awan-lebar.mp4", tall: "/videos/hero-awan-tegak.mp4" } as const;

/**
 * Video udara kompleks perkantoran pemerintah di IKN untuk latar bagian "Pembagian tugas" (23 detik, berulang mulus).
 * `wide` 16:9 untuk layar mendatar, `tall` 9:16 untuk HP tegak. Kredit: /public/images/ikn/CREDITS.md
 */
export const AERIAL_VIDEO = {
  wide: { src: "/videos/ikn-udara-lebar.mp4", poster: "/videos/ikn-udara-lebar.webp" },
  tall: { src: "/videos/ikn-udara-tegak.mp4", poster: "/videos/ikn-udara-tegak.webp" },
} as const;

/**
 * Video demo aplikasi di YouTube (https://youtu.be/XPQWPSU_DSA, 2:53) untuk bagian "Mengapa Sandira". `poster` = thumbnail
 * yang sama dengan di YouTube (1920 × 1080). Pemutar baru dimuat dari youtube-nocookie.com saat tombol putar ditekan
 * (components/landing/demo-video.tsx).
 */
export const DEMO_VIDEO = {
  youtubeId: "XPQWPSU_DSA",
  title: "Video demo Sandira",
  poster: "/images/demo-sampul.jpg",
  durationLabel: "2:53",
  durationText: "2 menit 53 detik",
} as const;

/** Foto suasana musyawarah & pengelolaan anggaran untuk bagian "Cara kerja" di /public/images/alur. Kredit: /public/images/alur/CREDITS.md */
export const ALUR_PHOTOS = {
  tahap1CatatUsulan: "/images/alur/tahap-1-catat-usulan.webp",
  tahap2PilihPrioritas: "/images/alur/tahap-2-pilih-prioritas.webp",
  tahap3CatatHasil: "/images/alur/tahap-3-catat-hasil.webp",
  tahap4CekDokumen: "/images/alur/tahap-4-cek-dokumen.webp",
  tahap5PengumumanResmi: "/images/alur/tahap-5-pengumuman-resmi.webp",
} as const;

/** Foto wilayah desa/kelurahan & aktivitas warga dari Wikimedia Commons di /public/images/desa. Kredit: /public/images/desa/CREDITS.md */
export const DESA_PHOTOS = {
  sukamajuKendal: "/images/desa/sukamaju-kendal.webp",
  tembalangSemarang: "/images/desa/tembalang-semarang.webp",
  wanasariSemarang: "/images/desa/wanasari-semarang.webp",
  musyawarahWarga: "/images/desa/musyawarah-warga.webp",
  gotongRoyongWarga: "/images/desa/gotong-royong-desa.webp",
  perawatanSaluran: "/images/desa/perawatan-saluran.webp",
  pengurusDesa: "/images/desa/pengurus-desa.webp",
  arsipCatatan: "/images/desa/arsip-catatan-hd.webp",
} as const;

export const CASE_PHOTOS: Record<string, string> = {
  "sukamaju-2026": DESA_PHOTOS.sukamajuKendal,
  "tembalang-2026": DESA_PHOTOS.tembalangSemarang,
  "wanasari-2026": DESA_PHOTOS.wanasariSemarang,
};

const PHOTO_BY_REGION: ReadonlyArray<[RegExp, string]> = [
  [/Sukamaju/i, DESA_PHOTOS.sukamajuKendal],
  [/Tembalang/i, DESA_PHOTOS.tembalangSemarang],
  [/Wanasari/i, DESA_PHOTOS.wanasariSemarang],
];

/** Pilih foto wilayah berdasarkan slug kasus atau nama desa/kelurahan; pakai foto desa bawaan jika wilayah baru. */
export function resolveCasePhoto(options: { caseSlug?: string | null; regionName?: string | null }): string {
  if (options.caseSlug && options.caseSlug in CASE_PHOTOS) {
    return CASE_PHOTOS[options.caseSlug]!;
  }
  if (options.regionName) {
    const matched = PHOTO_BY_REGION.find(([re]) => re.test(options.regionName!));
    if (matched) return matched[1];
  }
  return DESA_PHOTOS.sukamajuKendal;
}
