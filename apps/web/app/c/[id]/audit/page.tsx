import type { Metadata } from "next";
import { AuditView } from "@/components/app/views/audit";

export const metadata: Metadata = { title: "Jejak audit" };

export default function Page() {
  return <AuditView />;
}
