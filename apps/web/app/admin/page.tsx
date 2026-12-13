import type { Metadata } from "next";
import { ToastProvider } from "@/components/app/kit";
import { AdminView } from "@/components/pages/admin";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Halaman Pengurus Desa" };

export default function AdminPage() {
  return (
    <ToastProvider>
      <SiteHeader />
      <main>
        <AdminView />
      </main>
      <div className="print:hidden">
        <SiteFooter />
      </div>
    </ToastProvider>
  );
}
