import type { Metadata } from "next";
import { ToastProvider } from "@/components/app/kit";
import { SandboxView } from "@/components/pages/sandbox";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { CaseSlug } from "@/lib/demo/types";

export const metadata: Metadata = {
  title: "Sandbox 1-Klik",
  description: "Coba seluruh alur Sandira sebagai warga, perangkat desa, auditor, atau admin tanpa membuat akun.",
};

const SLUGS: readonly CaseSlug[] = ["sukamaju-2026", "tembalang-2026", "wanasari-2026"];

export default async function SandboxPage({ searchParams }: { searchParams: Promise<{ kasus?: string | string[] }> }) {
  const { kasus } = await searchParams;
  const pick = typeof kasus === "string" && (SLUGS as readonly string[]).includes(kasus) ? (kasus as CaseSlug) : null;
  return (
    <ToastProvider>
      <SiteHeader />
      <main>
        <SandboxView initialCase={pick} />
      </main>
      <SiteFooter />
    </ToastProvider>
  );
}
