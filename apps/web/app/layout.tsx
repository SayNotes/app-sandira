import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Sandira — Sanding & Suara",
    template: "%s · Sandira",
  },
  description:
    "Sandira mengawal usulan warga dari Musrenbang sampai APBDes: Quadratic Voting, Commit V1 ber-hash SHA-256, perbandingan otomatis V1 vs V2, dan Berita Acara ber-QR.",
  applicationName: "Sandira",
};

export const viewport: Viewport = {
  themeColor: "#2C99D6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="flex min-h-svh flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
