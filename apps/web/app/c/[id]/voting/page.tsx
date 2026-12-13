import type { Metadata } from "next";
import { VotingView } from "@/components/app/views/voting";

export const metadata: Metadata = { title: "Pilih usulan" };

export default function Page() {
  return <VotingView />;
}
