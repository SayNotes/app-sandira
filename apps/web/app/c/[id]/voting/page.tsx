import type { Metadata } from "next";
import { VotingView } from "@/components/app/views/voting";

export const metadata: Metadata = { title: "Ruang voting QV" };

export default function Page() {
  return <VotingView />;
}
