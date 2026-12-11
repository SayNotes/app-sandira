import type { Metadata } from "next";
import { ProposalsView } from "@/components/app/views/proposals";

export const metadata: Metadata = { title: "Usulan Musrenbang" };

export default function Page() {
  return <ProposalsView />;
}
