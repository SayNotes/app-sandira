import type { Metadata } from "next";
import { VerifyReportView } from "@/components/pages/verify";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export async function generateMetadata({ params }: { params: Promise<{ rid: string }> }): Promise<Metadata> {
  const { rid } = await params;
  return { title: `Verifikasi ${decodeURIComponent(rid)}` };
}

export default async function VerifyReportPage({ params }: { params: Promise<{ rid: string }> }) {
  const { rid } = await params;
  return (
    <>
      <SiteHeader />
      <main>
        <VerifyReportView rid={decodeURIComponent(rid)} />
      </main>
      <SiteFooter />
    </>
  );
}
