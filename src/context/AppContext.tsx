import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { ASSUMPTIONS, SEED_FACTS } from "../data/facts";
import { summarizePortfolio, type PortfolioSummary } from "../lib/portfolio";
import {
  loadPersistedState,
  mergeImportedInvoices,
  resetPersistedState,
  savePersistedState,
} from "../lib/storage";
import type {
  AssumptionsConfig,
  FactEntry,
  InvoiceRecord,
  MessageLogEntry,
  PersistedStateV1,
  SupplierProfile,
  WorkflowStageConfig,
} from "../types";

export interface AppContextValue {
  state: PersistedStateV1;
  facts: Map<string, FactEntry>;
  assumptions: AssumptionsConfig;
  portfolio: PortfolioSummary;
  storageBanner: string | null;
  lastActionSummary: string | null;
  setAsOf: (asOf: string) => void;
  updateSupplier: (supplier: SupplierProfile) => void;
  updateStages: (stages: WorkflowStageConfig[]) => void;
  importInvoices: (invoices: InvoiceRecord[], mode: "merge" | "replace") => void;
  resetDemoData: () => void;
  logSimulatedMessage: (entry: Omit<MessageLogEntry, "id" | "status">) => void;
  markInvoicePaid: (invoiceId: string, demoUtr: string) => void;
  setInvoicePtp: (invoiceId: string, ptpDate: string) => void;
  flagInvoiceDispute: (invoiceId: string, reason: string, note: string) => void;
  toggleWaOptOut: (invoiceId: string, optedOut: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPersistedState(), []);
  const [state, setState] = useState<PersistedStateV1>(initial.state);
  const [storageBanner, setStorageBanner] = useState<string | null>(() => {
    if (!initial.storageAvailable) {
      return "Browser storage is unavailable. Running with in-memory demo data.";
    }
    if (initial.recoveredFromCorrupt) {
      return "Saved browser data was unreadable. Restored default demo data.";
    }
    if (initial.versionMismatch) {
      return "Saved data used an older schema version. Restored default demo data.";
    }
    return null;
  });
  const [lastActionSummary, setLastActionSummary] = useState<string | null>(null);

  const persistAndSet = useCallback((updater: (prev: PersistedStateV1) => PersistedStateV1) => {
    setState((prev) => {
      const next = updater(prev);
      const ok = savePersistedState(next);
      if (!ok) {
        setStorageBanner("Unable to write to browser storage. Changes stay in memory for this session.");
      }
      return next;
    });
  }, []);

  const setAsOf = useCallback(
    (asOf: string) => {
      persistAndSet((prev) => ({ ...prev, asOf }));
    },
    [persistAndSet],
  );

  const updateSupplier = useCallback(
    (supplier: SupplierProfile) => {
      persistAndSet((prev) => ({ ...prev, supplier }));
    },
    [persistAndSet],
  );

  const updateStages = useCallback(
    (stages: WorkflowStageConfig[]) => {
      persistAndSet((prev) => ({ ...prev, settings: { ...prev.settings, stages } }));
    },
    [persistAndSet],
  );

  const importInvoices = useCallback(
    (invoices: InvoiceRecord[], mode: "merge" | "replace") => {
      persistAndSet((prev) => ({
        ...prev,
        invoices: mode === "replace" ? invoices : mergeImportedInvoices(prev.invoices, invoices),
      }));
      setLastActionSummary(
        `Imported ${invoices.length} invoice${invoices.length === 1 ? "" : "s"} (${mode}).`,
      );
    },
    [persistAndSet],
  );

  const resetDemoData = useCallback(() => {
    const fresh = resetPersistedState();
    setState(fresh);
    setStorageBanner(null);
    setLastActionSummary("Demo data reset to default 20 seed invoices.");
  }, []);

  const logSimulatedMessage = useCallback(
    (entry: Omit<MessageLogEntry, "id" | "status">) => {
      const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const fullEntry: MessageLogEntry = {
        ...entry,
        id,
        status: "SIMULATED_SENT",
      };
      persistAndSet((prev) => ({
        ...prev,
        messages: [fullEntry, ...prev.messages],
      }));
    },
    [persistAndSet],
  );

  const markInvoicePaid = useCallback(
    (invoiceId: string, demoUtr: string) => {
      persistAndSet((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.invoice_id === invoiceId
            ? {
                ...inv,
                status: "PAID",
                amount_paid_inr: inv.invoice_amount_inr,
              }
            : inv,
        ),
      }));
      setLastActionSummary(`Invoice ${invoiceId} marked PAID (simulated UTR: ${demoUtr}).`);
    },
    [persistAndSet],
  );

  const setInvoicePtp = useCallback(
    (invoiceId: string, ptpDate: string) => {
      persistAndSet((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.invoice_id === invoiceId ? { ...inv, ptp_date: ptpDate } : inv,
        ),
      }));
      setLastActionSummary(`Promise-to-Pay logged for ${invoiceId} (${ptpDate}); reminders paused.`);
    },
    [persistAndSet],
  );

  const flagInvoiceDispute = useCallback(
    (invoiceId: string, reason: string, note: string) => {
      persistAndSet((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.invoice_id === invoiceId ? { ...inv, written_objection_open: true } : inv,
        ),
      }));
      const cleanNote = note.trim() ? ` — ${note.trim()}` : "";
      setLastActionSummary(`Dispute flagged on ${invoiceId} (${reason}${cleanNote}); dunning paused.`);
    },
    [persistAndSet],
  );

  const toggleWaOptOut = useCallback(
    (invoiceId: string, optedOut: boolean) => {
      persistAndSet((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) =>
          inv.invoice_id === invoiceId ? { ...inv, wa_opted_out: optedOut } : inv,
        ),
      }));
    },
    [persistAndSet],
  );

  const portfolio = useMemo(
    () => summarizePortfolio(state.invoices, state.asOf, SEED_FACTS, ASSUMPTIONS),
    [state.invoices, state.asOf],
  );

  const value: AppContextValue = {
    state,
    facts: SEED_FACTS,
    assumptions: ASSUMPTIONS,
    portfolio,
    storageBanner,
    lastActionSummary,
    setAsOf,
    updateSupplier,
    updateStages,
    importInvoices,
    resetDemoData,
    logSimulatedMessage,
    markInvoicePaid,
    setInvoicePtp,
    flagInvoiceDispute,
    toggleWaOptOut,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}