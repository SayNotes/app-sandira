"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { AppRole } from "@sandira/shared";
import { ROLE_LABELS } from "@sandira/shared/enums";
import * as logic from "./logic";
import type { CaseSlug, DemoCycle, DemoRegion, DemoSession, DemoState, StartStage } from "./types";

/*
 * Penyimpanan sandbox di browser (localStorage). Semua aksi dijalankan berurutan
 * (antrian) dan memakai engine yang sama dengan server, termasuk rantai hash audit.
 * Fase 3 akan mengganti lapisan ini dengan Route Handlers + PostgreSQL.
 */

const STORAGE_KEY = "sandira:demo:v1";
export const CASE_SLUGS: readonly CaseSlug[] = ["sukamaju-2026", "tembalang-2026", "wanasari-2026"];

export const DEMO_NAMES: Record<AppRole, string> = {
  PUBLIK: "Pengunjung",
  WARGA: "Warga KK Demo",
  AUDITOR: "Hendra Wijaya (BPD)",
  PERANGKAT: "Budi Santoso (Kaur Perencanaan)",
  ADMIN: "Rina Kartika (Admin Desa)",
};

const DEFAULT_SESSION: DemoSession = { role: "PUBLIK", name: DEMO_NAMES.PUBLIK };
const SERVER_STATE: DemoState = { version: 1, hydrated: false, session: DEFAULT_SESSION, cycles: {} };

let state: DemoState = SERVER_STATE;
const listeners = new Set<() => void>();
let queue: Promise<unknown> = Promise.resolve();

function emit() {
  for (const l of listeners) l();
}

function persist() {
  try {
    const { hydrated: _h, ...rest } = state;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
  } catch {
    /* penyimpanan penuh / mode privat: tetap jalan di memori */
  }
}

function set(next: DemoState) {
  state = next;
  persist();
  emit();
}

export function hydrate() {
  if (state.hydrated || typeof window === "undefined") return;
  let loaded: DemoState = { ...SERVER_STATE, hydrated: true };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Omit<DemoState, "hydrated">;
      if (parsed.version === 1 && parsed.cycles && parsed.session) loaded = { ...parsed, hydrated: true };
    }
  } catch {
    /* data rusak: mulai bersih */
  }
  state = loaded;
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue) as Omit<DemoState, "hydrated">;
      state = { ...parsed, hydrated: true };
      emit();
    } catch {
      /* abaikan */
    }
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDemoState() {
  return state;
}

/** Menjalankan aksi secara berurutan agar dua klik cepat tidak saling menimpa. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

function requireCycle(id: string): DemoCycle {
  const cycle = state.cycles[id];
  if (!cycle) throw new logic.DemoError("Siklus tidak ditemukan. Mulai ulang dari halaman Sandbox.");
  return cycle;
}

function requireRole(capability: logic.Capability) {
  if (!logic.can(state.session.role, capability)) {
    const roles = logic.rolesFor(capability).map((r) => ROLE_LABELS[r]).join(" / ");
    throw new logic.DemoError(`Aksi ini hanya untuk ${roles}. Ganti peran terlebih dahulu.`);
  }
}

function saveCycle(cycle: DemoCycle) {
  set({ ...state, cycles: { ...state.cycles, [cycle.id]: cycle } });
}

function cycleAction(id: string, capability: logic.Capability | null, fn: (c: DemoCycle) => Promise<DemoCycle> | DemoCycle) {
  return enqueue(async () => {
    if (capability) requireRole(capability);
    const next = await fn(requireCycle(id));
    saveCycle(next);
    return next;
  });
}

/* ----------------------------------------------------------------- aksi */

export const demo = {
  setRole(role: AppRole) {
    set({ ...state, session: { role, name: DEMO_NAMES[role] } });
  },

  async startSandbox(caseSlug: CaseSlug, stage: StartStage, role: AppRole) {
    return enqueue(async () => {
      const cycle = await logic.buildCaseCycle(caseSlug, stage);
      set({ ...state, session: { role, name: DEMO_NAMES[role] }, cycles: { ...state.cycles, [cycle.id]: cycle } });
      return cycle;
    });
  },

  /** Dipanggil halaman siklus: membuat studi kasus otomatis (tahap DIFFED) bila belum ada. */
  async ensureCaseCycle(id: string) {
    if (state.cycles[id] || !CASE_SLUGS.includes(id as CaseSlug)) return state.cycles[id] ?? null;
    return enqueue(async () => {
      if (state.cycles[id]) return state.cycles[id]!;
      const cycle = await logic.buildCaseCycle(id as CaseSlug, "DIFFED");
      saveCycle(cycle);
      return cycle;
    });
  },

  async resetCycle(id: string, stage: StartStage) {
    return enqueue(async () => {
      const current = requireCycle(id);
      if (!current.caseSlug) throw new logic.DemoError("Siklus kustom tidak bisa direset ke studi kasus.");
      const cycle = await logic.buildCaseCycle(current.caseSlug, stage);
      saveCycle(cycle);
      return cycle;
    });
  },

  async createCycle(region: DemoRegion, year: number) {
    return enqueue(async () => {
      requireRole("manageCycle");
      const cycle = await logic.createCustomCycle(region, year);
      saveCycle(cycle);
      return cycle;
    });
  },

  deleteCycle(id: string) {
    const { [id]: _removed, ...rest } = state.cycles;
    set({ ...state, cycles: rest });
  },

  login(role: AppRole, name: string) {
    set({ ...state, session: { role, name } });
  },

  logout() {
    set({ ...state, session: DEFAULT_SESSION });
  },

  saveProposal(id: string, proposal: Omit<DemoCycle["proposals"][number], "baseVotes" | "baseVoters" | "qvTotalVotes" | "qvVoterCount">) {
    return cycleAction(id, "editProposals", (c) => {
      if (c.status !== "DRAFT") throw new logic.DemoError("Usulan hanya bisa diubah selama status DRAFT.");
      const title = proposal.title.trim();
      if (title.length < 5) throw new logic.DemoError("Judul usulan minimal 5 karakter.");
      if (!Number.isFinite(proposal.estBudget) || proposal.estBudget <= 0) throw new logic.DemoError("Estimasi biaya harus lebih dari 0.");
      const codeTaken = c.proposals.some((p) => p.code === proposal.code && p.id !== proposal.id);
      if (codeTaken) throw new logic.DemoError(`Kode ${proposal.code} sudah dipakai usulan lain.`);
      const exists = c.proposals.some((p) => p.id === proposal.id);
      const base = { baseVotes: 0, baseVoters: 0, qvTotalVotes: 0, qvVoterCount: 0 };
      const proposals = exists
        ? c.proposals.map((p) => (p.id === proposal.id ? { ...p, ...proposal, title } : p))
        : [...c.proposals, { ...base, ...proposal, title }];
      return { ...c, proposals, updatedAt: new Date().toISOString() };
    });
  },

  deleteProposal(id: string, proposalId: string) {
    return cycleAction(id, "editProposals", (c) => {
      if (c.status !== "DRAFT") throw new logic.DemoError("Usulan hanya bisa dihapus selama status DRAFT.");
      return { ...c, proposals: c.proposals.filter((p) => p.id !== proposalId), updatedAt: new Date().toISOString() };
    });
  },

  openVoting: (id: string) => cycleAction(id, "manageCycle", (c) => logic.openVoting(c, state.session.role)),
  submitBallot: (id: string, allocations: Record<string, number>) => cycleAction(id, "vote", (c) => logic.submitBallot(c, allocations)),
  lockV1: (id: string) => cycleAction(id, "lockV1", (c) => logic.lockV1(c, state.session.role)),
  importV2: (id: string, input: logic.V2ImportInput) => cycleAction(id, "importV2", (c) => logic.importV2(c, state.session.role, input)),
  confirmMatch: (id: string, rowId: string) => cycleAction(id, "reviewMatch", (c) => logic.confirmMatch(c, rowId, state.session.role)),
  rejectMatch: (id: string, rowId: string) => cycleAction(id, "reviewMatch", (c) => logic.rejectMatch(c, rowId, state.session.role)),
  manualMatch: (id: string, droppedId: string, injectedId: string) =>
    cycleAction(id, "reviewMatch", (c) => logic.manualMatch(c, droppedId, injectedId, state.session.role)),
  setReason: (id: string, rowId: string, input: logic.ReasonInput) =>
    cycleAction(id, "setReason", (c) => logic.setReason(c, rowId, input, state.session.role, state.session.name)),
  askClarification: (id: string, rowId: string, question: string) =>
    cycleAction(id, "askClarification", (c) => logic.askClarification(c, rowId, question, state.session.role)),
  answerClarification: (id: string, clarId: string, answer: string) =>
    cycleAction(id, "answerClarification", (c) => logic.answerClarification(c, clarId, answer, state.session.role)),
  publishReport: (id: string) => cycleAction(id, "publish", (c) => logic.publishReport(c, state.session.role)),
  tamper: (id: string) => cycleAction(id, null, (c) => logic.tamperOneEntry(c)),
  restoreTamper: (id: string) => cycleAction(id, null, (c) => logic.restoreTamper(c)),
};

/* ---------------------------------------------------------------- hooks */

export function useDemo(): DemoState {
  const snapshot = useSyncExternalStore(subscribe, getDemoState, () => SERVER_STATE);
  useEffect(() => {
    hydrate();
  }, []);
  return snapshot;
}

export function useSession(): DemoSession & { hydrated: boolean } {
  const s = useDemo();
  return { ...s.session, hydrated: s.hydrated };
}

export function useCycle(id: string): { cycle: DemoCycle | null; hydrated: boolean; role: AppRole } {
  const s = useDemo();
  const cycle = s.cycles[id] ?? null;
  useEffect(() => {
    if (s.hydrated && !cycle) void demo.ensureCaseCycle(id);
  }, [s.hydrated, cycle, id]);
  return { cycle, hydrated: s.hydrated, role: s.session.role };
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Terjadi kesalahan yang tidak terduga.";
}
