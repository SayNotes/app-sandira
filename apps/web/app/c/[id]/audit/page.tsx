import type { Metadata } from "next";
import { AuditView } from "@/components/app/views/audit";

export const metadata: Metadata = { title: "Riwayat perubahan" };

export default function Page() {
  return <AuditView />;
}
