"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { CirclePlay } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import type { SandboxRole } from "@sandira/shared/enums";
import { apiSend, errorMessage } from "@/lib/api/client";
import { useToast } from "./kit";
import { SpotlightGuide, type GuideStep } from "./spotlight-guide";

/*
 * Panduan latihan lintas halaman. Tampilannya dipasang sekali di CycleShell (tidak ikut dibongkar saat pindah halaman);
 * setiap halaman hanya mengirim langkah yang sedang berlaku lewat <GuideCue>. Panduan aktif selama alamat memuat
 * ?panduan=1, jadi memuat ulang halaman tidak memutus latihan.
 */

interface Cue {
  step: GuideStep;
  waiting: string | null;
  onBack?: () => void;
}

interface GuideApi {
  active: boolean;
  /** Bertambah setiap panduan dibuka; dipakai sebagai `key` agar langkahnya mulai dari awal. */
  run: number;
  open: () => void;
  close: () => void;
  /** Kerjakan `work` di balik pesan tunggu, lalu lanjutkan panduan di halaman `to`. */
  advance: (message: string, to: string, work?: () => Promise<unknown>) => void;
}

const GuideCtx = createContext<GuideApi | null>(null);

/**
 * Langkah yang dikirim halaman disimpan di luar state React: halaman mengirim ulang setiap kali dirender, dan hanya
 * tampilan panduan yang perlu tahu, bukan seluruh CycleShell.
 */
function createCueStore() {
  let cue: Cue | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => cue,
    set: (next: Cue | null) => {
      cue = next;
      listeners.forEach((fn) => fn());
    },
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}
const StoreCtx = createContext<ReturnType<typeof createCueStore> | null>(null);

function useCueStore() {
  const store = useContext(StoreCtx);
  if (!store) throw new Error("Panduan harus di dalam GuideProvider");
  return store;
}

/** Pesan tunggu baru ditampilkan setelah jeda ini, supaya pekerjaan singkat tidak membuat kotak berkedip. */
const WAIT_DELAY_MS = 250;
/** Halaman tujuan tidak punya panduan atau gagal dimuat: lepaskan layar. */
const GIVE_UP_MS = 12_000;

export function useGuide(): GuideApi {
  const ctx = useContext(GuideCtx);
  if (!ctx) throw new Error("useGuide harus di dalam GuideProvider");
  return ctx;
}

function replaceQuery(change: (params: URLSearchParams) => void) {
  const params = new URLSearchParams(window.location.search);
  change(params);
  window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
}

export function GuideProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const active = useSearchParams().get("panduan") === "1" && enabled;
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const [run, setRun] = useState(0);
  const [store] = useState(createCueStore);
  // Pesan tunggu bertahan sampai halaman tujuan benar-benar tampil, bukan hanya sampai `work` selesai.
  const [working, setWorking] = useState<string | null>(null);
  const [navigating, startNavigation] = useTransition();
  const [message, setMessage] = useState("");

  const open = useCallback(() => {
    setRun((n) => n + 1);
    replaceQuery((p) => {
      p.delete("status");
      p.delete("baris");
      p.set("panduan", "1");
    });
  }, []);
  const close = useCallback(() => {
    setWorking(null);
    replaceQuery((p) => p.delete("panduan"));
  }, []);
  const advance = useCallback(
    (text: string, to: string, work?: () => Promise<unknown>) => {
      setWorking(text);
      setMessage(text);
      void (async () => {
        try {
          if (work) {
            await work();
            await qc.invalidateQueries();
          }
          startNavigation(() => router.push(`${to}?panduan=1`));
        } catch (err) {
          toast("error", errorMessage(err));
        } finally {
          setWorking(null);
        }
      })();
    },
    [qc, router, toast],
  );

  const api = useMemo(() => ({ active, run, open, close, advance }), [active, run, open, close, advance]);
  return (
    <GuideCtx.Provider value={api}>
      <StoreCtx.Provider value={store}>
        {children}
        <GuideStage active={active} working={working ?? (navigating ? message : null)} onClose={close} />
      </StoreCtx.Provider>
    </GuideCtx.Provider>
  );
}

/** Kirim langkah yang berlaku di halaman ini. `waiting` menggantinya dengan pesan tunggu. */
export function GuideCue({ step, waiting = null, onBack }: { step: GuideStep; waiting?: string | null; onBack?: () => void }) {
  const store = useCueStore();
  useEffect(() => {
    store.set({ step, waiting, onBack });
  });
  useEffect(() => () => store.set(null), [store]);
  return null;
}

/** Tombol pembuka panduan; hanya tampil di halaman yang punya panduan untuk peran aktif. */
export function GuideOpenButton({ className }: { className?: string }) {
  const store = useCueStore();
  const { active, open } = useGuide();
  const available = useSyncExternalStore(store.subscribe, () => store.get() !== null, () => false);
  if (!available || active) return null;
  return (
    <button type="button" onClick={open} className={className}>
      <CirclePlay className="size-4" /> Buka panduan
    </button>
  );
}

function GuideStage({ active, working, onClose }: { active: boolean; working: string | null; onClose: () => void }) {
  const store = useCueStore();
  const cue = useSyncExternalStore(store.subscribe, store.get, () => null);
  const [last, setLast] = useState<Cue | null>(null);
  if (cue && cue !== last) setLast(cue);

  const wants = working ?? cue?.waiting ?? (cue ? null : "Membuka halaman…");
  const isWaiting = wants !== null;
  const [late, setLate] = useState(false);
  if (!isWaiting && late) setLate(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!active || !isWaiting) return;
    const show = window.setTimeout(() => setLate(true), WAIT_DELAY_MS);
    return () => window.clearTimeout(show);
  }, [active, isWaiting]);
  useEffect(() => {
    if (!active || cue || working) return;
    const giveUp = window.setTimeout(() => closeRef.current(), GIVE_UP_MS);
    return () => window.clearTimeout(giveUp);
  }, [active, cue, working]);

  // Tetap terpasang sebentar setelah ditutup supaya layar terang kembali perlahan.
  const [mounted, setMounted] = useState(active);
  if (active && !mounted) setMounted(true);
  useEffect(() => {
    document.documentElement.dataset.guide = active ? "on" : "off";
    if (active) return;
    const t = window.setTimeout(() => setMounted(false), 220);
    return () => window.clearTimeout(t);
  }, [active]);
  useEffect(() => () => void delete document.documentElement.dataset.guide, []);

  if (!mounted || !last) return null;
  return <SpotlightGuide step={last.step} waiting={active && isWaiting && late ? wants : null} blocked={isWaiting} closing={!active} onBack={last.onBack} onSkip={onClose} />;
}

/** Siapkan siklus latihan (masih di tahap memilih) untuk peran yang bekerja di tahap berikutnya. */
export async function preparePractice(cycleId: string, role: Exclude<SandboxRole, "WARGA">) {
  await apiSend("POST", `/api/cycles/${cycleId}/lock-v1`);
  if (role === "AUDITOR") await apiSend("POST", `/api/cycles/${cycleId}/upload-v2`, { sample: true });
  await switchPracticeRole(cycleId, role);
}

export async function switchPracticeRole(cycleId: string, role: SandboxRole) {
  await apiSend("POST", "/api/sandbox/role", { role, cycleId });
}
