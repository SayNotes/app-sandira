"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { AppRole, SandboxRole } from "@sandira/shared";
import { apiGet, apiSend } from "./client";
import type {
  AdminCycleStats,
  AuditPage,
  AuditVerification,
  BallotState,
  CycleSummary,
  DiffHistory,
  DiffView,
  Leaderboard,
  ProposalDto,
  RegionsData,
  SandboxLaunch,
  SessionState,
  V1Data,
} from "./types";

export const qk = {
  session: ["session"] as const,
  regions: ["regions"] as const,
  /** Berawalan "regions" agar ikut tersegarkan oleh useRefreshCycle. */
  adminStats: ["regions", "admin-stats"] as const,
  cycle: (id: string) => ["cycle", id] as const,
  proposals: (id: string) => ["cycle", id, "proposals"] as const,
  leaderboard: (id: string) => ["cycle", id, "leaderboard"] as const,
  ballot: (id: string) => ["cycle", id, "ballot"] as const,
  v1: (id: string) => ["cycle", id, "v1"] as const,
  diff: (id: string) => ["cycle", id, "diff"] as const,
  audit: (id: string) => ["cycle", id, "audit"] as const,
  auditVerify: (id: string) => ["cycle", id, "audit-verify"] as const,
  history: (id: string, diffId: string) => ["cycle", id, "history", diffId] as const,
};

export function useSession() {
  const q = useQuery({ ...sessionQuery, staleTime: 30_000 });
  const session = q.data?.session ?? { role: "PUBLIK" as AppRole };
  return {
    session,
    role: session.role,
    isSandbox: Boolean(session.sandboxSessionId),
    sandboxEnabled: q.data?.sandboxEnabled ?? true,
    loading: q.isPending,
  };
}

export function useRegions() {
  return useQuery({ queryKey: qk.regions, queryFn: () => apiGet<RegionsData>("/api/regions") });
}

export function useAdminStats(enabled: boolean) {
  return useQuery({
    queryKey: qk.adminStats,
    queryFn: () => apiGet<AdminCycleStats[]>("/api/admin/overview"),
    enabled,
    staleTime: 0,
    refetchInterval: 30_000,
  });
}

const sessionQuery = { queryKey: qk.session, queryFn: () => apiGet<SessionState>("/api/auth/me") };
const cycleQuery = (id: string) => ({ queryKey: qk.cycle(id), queryFn: () => apiGet<CycleSummary>(`/api/cycles/${id}`), retry: false });
const proposalsQuery = (id: string) => ({ queryKey: qk.proposals(id), queryFn: () => apiGet<ProposalDto[]>(`/api/cycles/${id}/proposals?sort=rank`) });
const ballotQuery = (id: string) => ({ queryKey: qk.ballot(id), queryFn: () => apiGet<BallotState>(`/api/cycles/${id}/ballot/me`), retry: false });

export function useCycleSummary(id: string, enabled = true) {
  return useQuery({ ...cycleQuery(id), enabled });
}

export function useProposals(id: string) {
  return useQuery(proposalsQuery(id));
}

export function useLeaderboard(id: string, live = false) {
  return useQuery({
    queryKey: qk.leaderboard(id),
    queryFn: () => apiGet<Leaderboard>(`/api/cycles/${id}/leaderboard`),
    refetchInterval: live ? 10_000 : false,
  });
}

export function useBallot(id: string, enabled: boolean) {
  return useQuery({ ...ballotQuery(id), enabled });
}

export function useV1(id: string, enabled: boolean) {
  return useQuery({ queryKey: qk.v1(id), queryFn: () => apiGet<V1Data>(`/api/cycles/${id}/v1`), enabled, retry: false });
}

export function useDiff(id: string, enabled = true) {
  return useQuery({ queryKey: qk.diff(id), queryFn: () => apiGet<DiffView>(`/api/cycles/${id}/diff`), enabled });
}

export function useDiffHistory(id: string, diffId: string | null) {
  return useQuery({
    queryKey: qk.history(id, diffId ?? "-"),
    queryFn: () => apiGet<DiffHistory>(`/api/diff/${diffId}/history`),
    enabled: Boolean(diffId),
  });
}

/** Mengambil seluruh entri jejak audit (paginasi kursor). */
export function useAudit(id: string) {
  return useQuery({
    queryKey: qk.audit(id),
    queryFn: async () => {
      const all: AuditPage["items"] = [];
      let after: number | null = 0;
      for (let guard = 0; guard < 50 && after !== null; guard++) {
        const page: AuditPage = await apiGet<AuditPage>(`/api/cycles/${id}/audit${after ? `?after=${after}` : ""}`);
        all.push(...page.items);
        after = page.items.length >= 100 ? page.nextCursor : null; // server membatasi 100 entri per halaman
      }
      return all;
    },
  });
}

export function useAuditVerify(id: string) {
  return useQuery({ queryKey: qk.auditVerify(id), queryFn: () => apiGet<AuditVerification>(`/api/cycles/${id}/audit/verify`) });
}

/** Segarkan semua data milik satu siklus (dan sesi) setelah mutasi. */
export function useRefreshCycle(id?: string) {
  const qc = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      id ? qc.invalidateQueries({ queryKey: ["cycle", id] }) : Promise.resolve(),
      qc.invalidateQueries({ queryKey: qk.session }),
      qc.invalidateQueries({ queryKey: qk.regions }),
    ]);
  }, [qc, id]);
}

export const SANDBOX_ROLES: readonly SandboxRole[] = ["WARGA", "AUDITOR", "PERANGKAT"];

export function useSwitchRole() {
  const qc = useQueryClient();
  return useCallback(
    async (role: SandboxRole, cycleId?: string) => {
      await apiSend("POST", "/api/sandbox/role", { role, cycleId });
      await qc.invalidateQueries();
    },
    [qc],
  );
}

/** Membuat salinan studi kasus terisolasi (mulai di tahap VOTING) dan menyetel sesi sandbox. */
export async function launchSandbox(slug: string): Promise<SandboxLaunch> {
  return apiSend<SandboxLaunch>("POST", `/api/sandbox/${slug}`);
}

/**
 * Latihan terpandu di desa contoh; mengembalikan alamat halaman yang panduannya langsung terbuka. Data halaman itu
 * diambil bersamaan di sini, jadi saat terbuka isinya sudah lengkap tanpa kerangka abu-abu.
 */
export function useLaunchPractice() {
  const qc = useQueryClient();
  const router = useRouter();
  return useCallback(async () => {
    const { cycleId } = await launchSandbox("sukamaju-2026");
    const path = `/c/${cycleId}/voting?panduan=1`;
    router.prefetch(path);
    await Promise.all([
      qc.fetchQuery({ ...sessionQuery, staleTime: 0 }),
      qc.prefetchQuery(cycleQuery(cycleId)),
      qc.prefetchQuery(proposalsQuery(cycleId)),
      qc.prefetchQuery(ballotQuery(cycleId)),
    ]);
    return path;
  }, [qc, router]);
}

export async function logout() {
  await apiSend("POST", "/api/auth/logout");
}
