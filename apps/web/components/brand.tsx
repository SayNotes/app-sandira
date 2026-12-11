import { cx } from "./ui";

/**
 * Logo Sandira: balon suara (Suara) berisi garis yang menyandingkan titik-titik
 * (Sanding). Dua titik sesuai aspirasi, satu titik Scarlet menandai penyimpangan.
 * Warna mengikuti tema Sky / Cloud / Scarlet.
 */
const TONES = {
  /** Di atas latar terang (header, halaman aplikasi). */
  color: { bubble: "#2C99D6", line: "#FFFFFF", dot: "#0B1F33", alert: "#EB2F33" },
  /** Di atas latar gelap/berwarna (hero, menu Sky, footer Ink). */
  light: { bubble: "#FFFFFF", line: "#2C99D6", dot: "#0B1F33", alert: "#EB2F33" },
} as const;

export function LogoMark({ className, tone = "color", title }: { className?: string; tone?: keyof typeof TONES; title?: string }) {
  const c = TONES[tone];
  return (
    <svg
      viewBox="110 135 980 980"
      className={cx("size-7 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect x="120" y="145" width="960" height="767" rx="190" fill={c.bubble} />
      <path d="M300 880 L300 1104 L492 880 Z" fill={c.bubble} />
      <polyline points="372,552 528,708 828,372" fill="none" stroke={c.line} strokeWidth="56" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="372" cy="552" r="66" fill={c.dot} />
      <circle cx="528" cy="708" r="66" fill={c.dot} />
      <circle cx="828" cy="372" r="81" fill={c.alert} />
    </svg>
  );
}
