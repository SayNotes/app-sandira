import { CASE_REGIONS } from "@sandira/seed-data/regions";

/** Wajib tampil di halaman contoh & simulasi: nama wilayahnya ada di peta, tetapi seluruh isinya karangan. */
export const DEMO_DATA_LABEL = "Data fiktif untuk demonstrasi";

/** Salah satu dari tiga desa contoh, termasuk salinannya di simulasi. Desa yang dibuat pengurus desa tidak termasuk. */
export function isDemoRegion(name: string, district: string | null): boolean {
  return Object.values(CASE_REGIONS).some((r) => r.name === name && r.district === district);
}

/**
 * Pengganti ID desa untuk tautan umum (footer, beranda): `/c/desa-saya/diff` terbuka di desa tempat sesi ini terdaftar,
 * yaitu simulasi yang sedang berjalan atau desa pada kartu kode. Pengunjung lain diantar ke contoh Desa Sukamaju.
 */
export const OWN_VILLAGE_SLUG = "desa-saya";
export const OWN_VILLAGE_PATH = `/c/${OWN_VILLAGE_SLUG}`;
