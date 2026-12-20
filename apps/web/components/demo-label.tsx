import { Info } from "lucide-react";
import { DEMO_DATA_LABEL } from "@/lib/demo";
import { cx } from "./ui";

/** Penanda bahwa data di dekatnya karangan. Ukuran & warna huruf mengikuti tempatnya. */
export function DemoLabel({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 font-semibold", className)}>
      <Info aria-hidden className="size-4 shrink-0" /> {DEMO_DATA_LABEL}
    </span>
  );
}

/** Pita selebar layar tepat di bawah header, untuk halaman yang seluruh isinya data contoh. */
export function DemoStrip() {
  return (
    <div className="gutter flex bg-ink py-2 text-sm text-white print:hidden">
      <DemoLabel />
    </div>
  );
}
