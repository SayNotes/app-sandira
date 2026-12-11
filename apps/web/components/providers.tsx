"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as Toast from "@radix-ui/react-toast";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastContextValue {
  pushToast: (item: Omit<ToastItem, "id">) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      pushToast: () => undefined,
    };
  }
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 4_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const pushToast = React.useCallback((item: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...item, id }]);
  }, []);

  const dismissToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={200}>
        <ToastContext.Provider value={{ pushToast }}>
          <Toast.Provider swipeDirection="right" duration={4500}>
            {children}
            {toasts.map((t) => {
              const tone = t.tone ?? "info";
              const toneClasses =
                tone === "success"
                  ? "border-[var(--matched-border)] bg-[var(--surface)] text-[var(--text)]"
                  : tone === "error"
                    ? "border-[var(--injected-border)] bg-[var(--surface)] text-[var(--text)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]";

              return (
                <Toast.Root
                  key={t.id}
                  open
                  onOpenChange={(open) => {
                    if (!open) dismissToast(t.id);
                  }}
                  className={`overlay-shadow flex items-start gap-3 rounded-[10px] border p-3.5 ${toneClasses}`}
                >
                  <span className="mt-0.5 shrink-0">
                    {tone === "success" ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--matched)]" aria-hidden="true" />
                    ) : tone === "error" ? (
                      <AlertCircle className="h-4 w-4 text-[var(--injected)]" aria-hidden="true" />
                    ) : (
                      <Info className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Toast.Title className="text-sm font-semibold leading-5">
                      {t.title}
                    </Toast.Title>
                    {t.description ? (
                      <Toast.Description className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                        {t.description}
                      </Toast.Description>
                    ) : null}
                  </div>
                  <Toast.Close
                    aria-label="Tutup pemberitahuan"
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Toast.Close>
                </Toast.Root>
              );
            })}
            <Toast.Viewport className="fixed right-4 bottom-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none" />
          </Toast.Provider>
        </ToastContext.Provider>
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
