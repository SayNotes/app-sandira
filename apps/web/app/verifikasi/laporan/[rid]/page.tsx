import type { Metadata } from "next";
import { VerifyReportView } from "@/components/pages/verify";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export async function generateMetadata({ params }: { params: Promise<{ rid: string }> }): Promise<Metadata> {
  const { rid } = await params;
  return { title: `Verifikasi ${decodeURIComponent(rid)}` };
}

export default async function VerifyReportPage({ params, searchParams }: { params: Promise<{ rid: string }>; searchParams: Promise<{ h?: string | string[] }> }) {
  const { rid } = await params;
  const { h } = await searchParams;
  const shortHash = typeof h === "string" && /^[0-9a-f]{4,64}$/i.test(h) ? h.toLowerCase() : null;
  return (
    <>
      <SiteHeader />
      <main>
        <VerifyReportView rid={decodeURIComponent(rid)} h={shortHash} />
      </main>
      <SiteFooter />
    </>
  );
}
