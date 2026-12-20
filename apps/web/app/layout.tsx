import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { INTRO_HEAD_SCRIPT } from "@/lib/intro";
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
    "Sandira membantu warga mengawal usulan musyawarah desa sampai anggaran disahkan: mulai dari memilih usulan penting, membandingkan dengan anggaran akhir, hingga mengecek keaslian laporan resmi.",
  applicationName: "Sandira",
};

export const viewport: Viewport = {
  themeColor: "#2C99D6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: skrip di bawah boleh menambah atribut pada <html> sebelum React berjalan.
    <html lang="id" data-scroll-behavior="smooth" className={`${jakarta.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_HEAD_SCRIPT }} />
      </head>
      <body className="flex min-h-svh flex-col font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
