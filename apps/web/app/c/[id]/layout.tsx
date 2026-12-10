import { CycleShell } from "@/components/app/cycle-shell";

export default async function CycleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CycleShell id={decodeURIComponent(id)}>{children}</CycleShell>;
}
