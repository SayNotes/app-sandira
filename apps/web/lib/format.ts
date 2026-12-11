const idrFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

/**
 * Format angka bulat Rupiah tanpa spasi sesuai NFR-10: Rp1.250.000
 */
export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "—";
  }
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rp${idrFormatter.format(Math.abs(Math.round(amount)))}`;
}

/**
 * Format selisih Rupiah bertanda (+Rp5.000.000 / -Rp125.000.000 / Rp0)
 */
export function formatRupiahDelta(delta: number | null | undefined): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) {
    return "—";
  }
  if (delta === 0) return "Rp0";
  const sign = delta > 0 ? "+" : "-";
  return `${sign}Rp${idrFormatter.format(Math.abs(Math.round(delta)))}`;
}

/**
 * Format Rupiah ringkas untuk sumbu grafik (Rp125 jt / Rp1,85 M)
 */
export function formatRupiahCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toLocaleString("id-ID", {
      maximumFractionDigits: 2,
    });
    return `${sign}Rp${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    });
    return `${sign}Rp${val} jt`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toLocaleString("id-ID", {
      maximumFractionDigits: 0,
    });
    return `${sign}Rp${val} rb`;
  }
  return `${sign}Rp${idrFormatter.format(abs)}`;
}

/**
 * Format persentase selisih dengan koma desimal Indonesia (+2,8% / -50,0%)
 */
export function formatPctDelta(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return "—";
  }
  const sign = pct > 0 ? "+" : "";
  const formatted = pct.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  return `${sign}${formatted}%`;
}

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

/**
 * Format tanggal Indonesia di zona waktu WIB (Asia/Jakarta), misal: "10 Des 2026, 20.41 WIB"
 */
export function formatDateTimeWib(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";

  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = Number(get("day"));
  const monthIdx = Number(get("month")) - 1;
  const year = get("year");
  const hour = get("hour").padStart(2, "0");
  const minute = get("minute").padStart(2, "0");

  return `${day} ${SHORT_MONTHS_ID[monthIdx] ?? ""} ${year}, ${hour}.${minute} WIB`;
}

export function formatDateWib(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";

  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = Number(get("day"));
  const monthIdx = Number(get("month")) - 1;
  const year = get("year");

  return `${day} ${SHORT_MONTHS_ID[monthIdx] ?? ""} ${year}`;
}

/**
 * Menyingkat hash SHA-256 64 karakter menjadi 4e07a1…c9d2
 */
export function shortenHash(hash: string | null | undefined, head = 6, tail = 4): string {
  if (!hash) return "—";
  if (hash.length <= head + tail + 2) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}
