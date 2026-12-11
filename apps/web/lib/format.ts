const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat("id-ID");

/** Rp185.000.000 */
export function formatRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return rupiah.format(value).replace(/\s/g, "");
}

/** Rp185 jt / Rp1,85 M — untuk kartu ringkas */
export function formatRupiahShort(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  }
  return `${sign}${formatRupiah(abs)}`;
}

export function formatNumber(value: number): string {
  return number.format(value);
}

/** 62,31% */
export function formatPct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return "—";
  return `${value.toLocaleString("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: digits })}%`;
}

/** +5,00% / −50,00% */
export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "±";
  return `${sign}${Math.abs(value).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

export function formatSignedRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "±";
  return `${sign}${formatRupiah(Math.abs(value))}`;
}

const dateTime = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const dateOnly = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateTime.format(new Date(iso));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateOnly.format(new Date(iso));
}

/** a1b2c3d4…e5f6a7 */
export function shortHash(hash: string | null | undefined, head = 8, tail = 6): string {
  if (!hash) return "—";
  if (hash.length <= head + tail + 1) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

/* ---------------------------------------------- helper backend (dari main) */

const idrFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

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
