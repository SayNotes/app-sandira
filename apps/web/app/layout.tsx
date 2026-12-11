import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppProviders } from "@/components/providers";
import { Footer } from "@/components/layout/Footer";
import { TopBar } from "@/components/layout/TopBar";
import { getCurrentSession } from "@/lib/auth/session";
import { isSandboxEnabled } from "@/lib/env";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sandira — Sanding & Suara | Audit Usulan Musrenbang vs APBDes",
  description:
    "Platform akuntabilitas perencanaan anggaran desa dan kelurahan berbasis Quadratic Voting, Commit Hash SHA-256, dan Policy Diff-Checker.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  const sandboxEnabled = isSandboxEnabled();

  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        <AppProviders>
          <TopBar initialSession={session} sandboxEnabled={sandboxEnabled} />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
