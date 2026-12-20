import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PHOTOS } from "@/lib/media";
import { LogoMark } from "@/components/brand";
import { CompactFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-svh flex-col overflow-hidden bg-ink text-white">
      <Image src={PHOTOS.plazaSeremoni} alt="" fill sizes="100vw" className="-z-10 object-cover opacity-45" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_31_51/0.4),rgb(11_31_51/0.92))]" />
      <div className="gutter flex h-20 items-center">
        <Link href="/" className="flex items-center gap-3 font-bold tracking-tight">
          <LogoMark tone="light" /> Sandira
        </Link>
      </div>
      <div className="gutter flex flex-1 flex-col justify-end pb-16">
        <p className="display-xxl text-[28vw] text-white/90 md:text-[22vw]">404</p>
        <div className="mt-6 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Halaman ini tidak ada di anggaran.</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/" className="inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-ink hover:bg-cloud">
              Ke beranda
            </Link>
            <Link href="/sandbox" className="inline-flex h-12 items-center gap-2 rounded-full bg-scarlet px-6 text-sm font-semibold text-white hover:bg-scarlet-600">
              Coba simulasi <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
      <CompactFooter className="border-white/20 text-white/80" />
    </main>
  );
}
