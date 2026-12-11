import type { Metadata } from "next";
import { ReportView } from "@/components/app/views/report";

export const metadata: Metadata = { title: "Berita Acara" };

export default function Page() {
  return <ReportView />;
}
