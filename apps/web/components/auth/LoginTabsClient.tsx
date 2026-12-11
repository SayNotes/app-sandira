"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as Tabs from "@radix-ui/react-tabs";
import { KeyRound, UserCheck } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";

interface CycleOption {
  id: string;
  regionName: string;
  year: number;
  status: string;
}

export function LoginTabsClient({
  cycles,
  defaultCycleId,
  nextPath,
}: {
  cycles: CycleOption[];
  defaultCycleId?: string;
  nextPath?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [selectedCycleId, setSelectedCycleId] = React.useState(
    defaultCycleId ?? cycles[0]?.id ?? "",
  );
  const [voterToken, setVoterToken] = React.useState("");
  const [staffEmail, setStaffEmail] = React.useState("");
  const [staffPassword, setStaffPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleVoterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCycleId) {
      pushToast({
        tone: "error",
        title: "Pilih siklus anggaran",
        description: "Pilih wilayah dan tahun anggaran terlebih dahulu.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cycleId: selectedCycleId,
          token: voterToken,
        }),
      });
      const json = (await res.json()) as {
        data?: unknown;
        error?: { message: string };
      };
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Token tidak dapat digunakan",
          description: json.error?.message ?? "Periksa kembali 12 karakter token pemilih Anda.",
        });
        return;
      }

      pushToast({
        tone: "success",
        title: "Berhasil masuk sebagai Warga",
        description: "Pilihan suara Anda dijamin anonim dengan HMAC-SHA256.",
      });
      router.push(nextPath || `/c/${selectedCycleId}/voting`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: staffEmail,
          password: staffPassword,
        }),
      });
      const json = (await res.json()) as {
        data?: { session: { role: string; userName?: string } };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        pushToast({
          tone: "error",
          title: "Gagal masuk akun staf",
          description: json.error?.message ?? "Periksa kembali email dan kata sandi.",
        });
        return;
      }

      pushToast({
        tone: "success",
        title: `Selamat datang, ${json.data.session.userName ?? json.data.session.role}`,
      });
      const target =
        nextPath ||
        (json.data.session.role === "ADMIN"
          ? "/admin"
          : cycles[0]
            ? `/c/${cycles[0].id}`
            : "/");
      router.push(target);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Tabs.Root defaultValue="warga" className="space-y-4">
      <Tabs.List
        aria-label="Pilih cara masuk"
        className="grid grid-cols-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface-subtle)] p-1"
      >
        <Tabs.Trigger
          value="warga"
          className="flex cursor-pointer items-center justify-center gap-2 rounded-[8px] py-2 text-xs font-semibold text-[var(--text-muted)] data-[state=active]:bg-[var(--surface)] data-[state=active]:text-[var(--brand)] sm:text-sm"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>Warga (Token KK)</span>
        </Tabs.Trigger>
        <Tabs.Trigger
          value="staf"
          className="flex cursor-pointer items-center justify-center gap-2 rounded-[8px] py-2 text-xs font-semibold text-[var(--text-muted)] data-[state=active]:bg-[var(--surface)] data-[state=active]:text-[var(--brand)] sm:text-sm"
        >
          <UserCheck className="h-4 w-4" aria-hidden="true" />
          <span>Perangkat / Auditor</span>
        </Tabs.Trigger>
      </Tabs.List>

      {/* Tab Warga */}
      <Tabs.Content value="warga">
        <Card>
          <CardBody>
            <form onSubmit={handleVoterSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="voter-cycle"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Siklus Anggaran Wilayah
                </label>
                <select
                  id="voter-cycle"
                  value={selectedCycleId}
                  onChange={(e) => setSelectedCycleId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                >
                  {cycles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.regionName} — Tahun {c.year} ({c.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="voter-token"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Kode Token Pemilih (12 karakter)
                </label>
                <input
                  id="voter-token"
                  type="text"
                  required
                  placeholder="Contoh: SKMJ-2026-WRG2"
                  value={voterToken}
                  onChange={(e) => setVoterToken(e.target.value.toUpperCase())}
                  className="font-mono-num mt-1.5 h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm uppercase"
                />
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  Dibagikan oleh panitia RT/RW (1 KK = 1 token). Sandira tidak meminta maupun menyimpan NIK atau Nomor KK.
                </p>
              </div>

              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs">
                <p className="font-semibold text-[var(--text)]">
                  Token Demo Pengujian:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {[
                    { label: "Sukamaju", token: "SKMJ-2026-WRG2" },
                    { label: "Tembalang", token: "TMBL-2026-WRG2" },
                    { label: "Wanasari", token: "WNSR-2026-WRG2" },
                  ].map((d) => (
                    <button
                      key={d.token}
                      type="button"
                      onClick={() => {
                        setVoterToken(d.token);
                        const match = cycles.find((c) =>
                          c.regionName.toLowerCase().includes(d.label.toLowerCase()),
                        );
                        if (match) setSelectedCycleId(match.id);
                      }}
                      className="font-mono-num cursor-pointer rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium hover:border-[var(--brand)] hover:text-[var(--brand)]"
                    >
                      {d.label}: {d.token}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? "Memverifikasi token…" : "Masuk Ruang Pemilih"}
              </Button>
            </form>
          </CardBody>
        </Card>
      </Tabs.Content>

      {/* Tab Staf */}
      <Tabs.Content value="staf">
        <Card>
          <CardBody>
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="staff-email"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Alamat Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  placeholder="nama@sandira.id"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-password"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Kata Sandi
                </label>
                <input
                  id="staff-password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                />
              </div>

              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs">
                <p className="font-semibold text-[var(--text)]">
                  Isi Cepat Akun Demo Penjurian:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {[
                    { label: "Admin Desa", email: "admin@sandira.id" },
                    { label: "Perangkat Desa", email: "perangkat@sandira.id" },
                    { label: "Auditor BPD", email: "auditor@sandira.id" },
                  ].map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setStaffEmail(acc.email);
                        setStaffPassword("Sandira2026!");
                      }}
                      className="cursor-pointer rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--brand)] hover:text-[var(--brand)]"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? "Memeriksa akun…" : "Masuk Akun Staf"}
              </Button>
            </form>
          </CardBody>
        </Card>
      </Tabs.Content>
    </Tabs.Root>
  );
}
