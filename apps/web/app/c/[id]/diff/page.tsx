import type { Metadata } from "next";
import { Suspense } from "react";
import { DiffView } from "@/components/app/views/diff";

export const metadata: Metadata = { title: "Bandingkan anggaran" };

export default function Page() {
  return (
    <Suspense>
      <DiffView />
    </Suspense>
  );
}
