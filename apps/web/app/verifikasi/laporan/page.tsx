import type { Metadata } from "next";
import { VerifyIndexView } from "@/components/pages/verify";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Cek keaslian Berita Acara",
  description: "Cek apakah Berita Acara desa asli dan belum diubah, cukup dengan memindai kode QR.",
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
