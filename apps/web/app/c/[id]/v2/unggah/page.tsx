import type { Metadata } from "next";
import { UploadView } from "@/components/app/views/upload";

export const metadata: Metadata = { title: "Unggah APBDes final" };

export default function Page() {
  return <UploadView />;
}
