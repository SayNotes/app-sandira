import type { Metadata } from "next";
import { V1View } from "@/components/app/views/v1";

export const metadata: Metadata = { title: "Commit V1" };

export default function Page() {
  return <V1View />;
}
