import type { Metadata } from "next";
import { VerifyIndexView } from "@/components/pages/verify";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Verifikasi Berita Acara",
  description: "Periksa keaslian Berita Acara Sandira dengan menghitung ulang hash laporan dan jejak audit.",
};

export default function VerifyIndexPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <VerifyIndexView />
      </main>
      <SiteFooter />
    </>
  );
}
