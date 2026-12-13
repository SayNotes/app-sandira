import type { Metadata } from "next";
import { V1View } from "@/components/app/views/v1";

export const metadata: Metadata = { title: "Hasil suara warga" };

export default function Page() {
  return <V1View />;
}
