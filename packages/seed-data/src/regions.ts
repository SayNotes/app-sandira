import type { RegionType } from "@sandira/shared";

/**
 * Identitas wilayah ketiga contoh desa. Dipisah dari isi studi kasus (cases.ts) supaya halaman web bisa mengenali
 * desa contoh tanpa ikut mengunduh seluruh datanya.
 */
export const CASE_REGIONS = {
  "sukamaju-2026": { name: "Desa Sukamaju", type: "DESA", district: "Kec. Boja", regency: "Kab. Kendal" },
  "tembalang-2026": { name: "Kelurahan Tembalang", type: "KELURAHAN", district: "Kec. Tembalang", regency: "Kota Semarang" },
  "wanasari-2026": { name: "Desa Wanasari", type: "DESA", district: "Kec. Suruh", regency: "Kab. Semarang" },
} as const satisfies Record<string, { name: string; type: RegionType; district: string; regency: string }>;

export type CaseSlug = keyof typeof CASE_REGIONS;
