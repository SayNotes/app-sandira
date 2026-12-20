import { PAGE_LOAD_START } from "@/lib/page-load";

/** Dipanggil Next.js setiap kali perpindahan halaman dimulai, baik lewat tautan, tombol, maupun tombol kembali browser. */
export function onRouterTransitionStart(url: string, type: "push" | "replace" | "traverse") {
  // replace hanya meneruskan alamat umum (/c/desa-saya) ke alamat desanya, bukan perpindahan baru.
  if (type !== "replace") window.dispatchEvent(new CustomEvent(PAGE_LOAD_START, { detail: url }));
}
