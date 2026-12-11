import type { Metadata } from "next";
import { OverviewView } from "@/components/app/views/overview";

export const metadata: Metadata = { title: "Ringkasan siklus" };

export default function Page() {
  return <OverviewView />;
}
