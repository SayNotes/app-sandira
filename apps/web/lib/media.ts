/** Foto IKN di /public/images/ikn. Kredit lengkap: /public/images/ikn/CREDITS.md */
export const PHOTOS = {
  /** Hero: foto langit berawan + gedung (= frame pertama video langit hero) dan potongan gedung (alfa). */
  heroBg: "/images/ikn/hero-awan.webp",
  heroFg: "/images/ikn/hero-fg.webp",
  istanaGaruda: "/images/ikn/istana-garuda.webp",
  kawasanInti: "/images/ikn/kawasan-inti.webp",
  rsNusantara: "/images/ikn/rs-nusantara.webp",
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
 * Video demo aplikasi di YouTube (https://youtu.be/DWicZfLmHxs, 2:54) untuk bagian "Mengapa Sandira". `poster` = thumbnail
 * yang sama dengan di YouTube (1920 × 1080). Pemutar baru dimuat dari youtube-nocookie.com saat tombol putar ditekan
 * (components/landing/demo-video.tsx).
 */
export const DEMO_VIDEO = {
  youtubeId: "DWicZfLmHxs",
  title: "Video demo Sandira",
  poster: "/images/demo-sampul.jpg",
  durationLabel: "2:54",
  durationText: "2 menit 54 detik",
} as const;

export const PHOTO_CREDITS: ReadonlyArray<{ label: string; author: string; license: string; url: string }> = [
  {
    label: "Pemungutan suara di Nusantara",
    author: "Humas Otorita IKN",
    license: "Domain publik",
    url: "https://commons.wikimedia.org/wiki/File:Inserting_ballot_in_Nusantara_(2024).jpg",
  },
  {
    label: "Istana Garuda IKN",
    author: "Dianrana",
    license: "CC0",
    url: "https://commons.wikimedia.org/wiki/File:Istana_Garuda_IKN.png",
  },
  {
    label: "Kemenko 1 di IKN",
    author: "Pemerintah Indonesia",
    license: "Domain publik",
    url: "https://commons.wikimedia.org/wiki/File:Kemenko1_di_IKN.jpg",
  },
  {
    label: "Kawasan inti Nusantara",
    author: "PUPR Permukiman Kaltim",
    license: "Domain publik",
    url: "https://commons.wikimedia.org/wiki/File:Nusantara,_June_2024.png",
  },
  {
    label: "Plaza Seremoni",
    author: "Otorita IKN",
    license: "Domain publik",
    url: "https://commons.wikimedia.org/wiki/File:Plaza_Seremoni.jpg",
  },
  {
    label: "RSUP Ibu Kota Nusantara",
    author: "Hukmas RSIKN",
    license: "CC BY 4.0",
    url: "https://commons.wikimedia.org/wiki/File:RSUP_Ibu_Kota_Nusantara.jpg",
  },
  {
    label: "Trem otonom IKN",
    author: "Otorita IKN",
    license: "Domain publik",
    url: "https://commons.wikimedia.org/wiki/File:Trem_otonom_terpadu_IKN.jpg",
  },
];

export const CASE_PHOTOS: Record<string, string> = {
  "sukamaju-2026": PHOTOS.kawasanInti,
  "tembalang-2026": PHOTOS.istanaGaruda,
  "wanasari-2026": PHOTOS.plazaSeremoni,
};
