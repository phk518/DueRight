import { SEED_SUPPLIER } from "../data/seedSupplier";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import { parseInvoicesCsvText } from "./csv";
import type {
  InvoiceRecord,
  MessageLogEntry,
  PersistedStateV1,
  SupplierProfile,
  WorkflowStageConfig,
} from "../types";

export const STORAGE_KEY = "dueright:v1";
export const SCHEMA_VERSION = 1;
export const DEFAULT_AS_OF = "2026-12-30";

export const DEFAULT_STAGES: WorkflowStageConfig[] = [
  {
    id: "T-3",
    label: "T-3 days (pre-due)",
    offsetDays: -3,
    enabled: true,
    channels: ["WhatsApp"],
    highRiskOnly: true,
  },
  {
    id: "DUE",
    label: "Due date",
    offsetDays: 0,
    enabled: true,
    channels: ["WhatsApp"],
    highRiskOnly: false,
  },
  {
    id: "PLUS_7",
    label: "+7 days overdue",
    offsetDays: 7,
    enabled: true,
    channels: ["WhatsApp", "Email"],
    highRiskOnly: false,
  },
  {
    id: "PLUS_15",
    label: "+15 days overdue",
    offsetDays: 15,
    enabled: true,
    channels: ["Email", "WhatsApp"],
    highRiskOnly: false,
  },
];

export interface LoadStateResult {
  state: PersistedStateV1;
  storageAvailable: boolean;
  recoveredFromCorrupt: boolean;
  versionMismatch: boolean;
}

function cloneSupplier(s: SupplierProfile): SupplierProfile {
  return { ...s };
}

function cloneStages(stages: WorkflowStageConfig[]): WorkflowStageConfig[] {
  return stages.map((st) => ({ ...st, channels: [...st.channels] }));
}

export function createSeedState(asOf: string = DEFAULT_AS_OF): PersistedStateV1 {
  const parsed = parseInvoicesCsvText(SEED_INVOICES_CSV);
  return {
    schemaVersion: SCHEMA_VERSION,
    invoices: parsed.invoices,
    supplier: cloneSupplier(SEED_SUPPLIER),
    settings: {
      stages: cloneStages(DEFAULT_STAGES),
    },
    messages: [],
    asOf,
  };
}

function isValidPersistedShape(raw: unknown): raw is PersistedStateV1 {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) return false;
  if (!Array.isArray(obj.invoices)) return false;
  if (!obj.supplier || typeof obj.supplier !== "object") return false;
  if (!obj.settings || typeof obj.settings !== "object") return false;
  const settings = obj.settings as Record<string, unknown>;
  if (!Array.isArray(settings.stages)) return false;
  if (!Array.isArray(obj.messages)) return false;
  if (typeof obj.asOf !== "string") return false;
  return true;
}

export function loadPersistedState(storage?: Pick<Storage, "getItem">): LoadStateResult {
  const fallback = createSeedState(DEFAULT_AS_OF);
  let target: Pick<Storage, "getItem"> | undefined = storage;
  if (!target) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        target = window.localStorage;
      }
    } catch {
      return {
        state: fallback,
        storageAvailable: false,
        recoveredFromCorrupt: false,
        versionMismatch: false,
      };
    }
  }

  if (!target) {
    return {
      state: fallback,
      storageAvailable: false,
      recoveredFromCorrupt: false,
      versionMismatch: false,
    };
  }

  let rawText: string | null = null;
  try {
    rawText = target.getItem(STORAGE_KEY);
  } catch {
    return {
      state: fallback,
      storageAvailable: false,
      recoveredFromCorrupt: false,
      versionMismatch: false,
    };
  }

  if (!rawText) {
    return {
      state: fallback,
      storageAvailable: true,
      recoveredFromCorrupt: false,
      versionMismatch: false,
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      state: fallback,
      storageAvailable: true,
      recoveredFromCorrupt: true,
      versionMismatch: false,
    };
  }

  if (parsedJson && typeof parsedJson === "object") {
    const ver = (parsedJson as Record<string, unknown>).schemaVersion;
    if (ver !== undefined && ver !== SCHEMA_VERSION) {
      return {
        state: fallback,
        storageAvailable: true,
        recoveredFromCorrupt: false,
        versionMismatch: true,
      };
    }
  }

  if (!isValidPersistedShape(parsedJson)) {
    return {
      state: fallback,
      storageAvailable: true,
      recoveredFromCorrupt: true,
      versionMismatch: false,
    };
  }

  return {
    state: {
      schemaVersion: SCHEMA_VERSION,
      invoices: parsedJson.invoices,
      supplier: { ...SEED_SUPPLIER, ...parsedJson.supplier },
      settings: {
        stages:
          parsedJson.settings.stages.length === 4
            ? parsedJson.settings.stages
            : cloneStages(DEFAULT_STAGES),
      },
      messages: parsedJson.messages as MessageLogEntry[],
      asOf: parsedJson.asOf || DEFAULT_AS_OF,
    },
    storageAvailable: true,
    recoveredFromCorrupt: false,
    versionMismatch: false,
  };
}

export function savePersistedState(
  state: PersistedStateV1,
  storage?: Pick<Storage, "setItem">,
): boolean {
  let target: Pick<Storage, "setItem"> | undefined = storage;
  if (!target) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        target = window.localStorage;
      }
    } catch {
      return false;
    }
  }
  if (!target) return false;
  try {
    const payload: PersistedStateV1 = {
      ...state,
      schemaVersion: SCHEMA_VERSION,
    };
    target.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function resetPersistedState(storage?: Pick<Storage, "setItem">): PersistedStateV1 {
  const seed = createSeedState(DEFAULT_AS_OF);
  savePersistedState(seed, storage);
  return seed;
}

export function mergeImportedInvoices(
  existing: InvoiceRecord[],
  imported: InvoiceRecord[],
): InvoiceRecord[] {
  const byId = new Map<string, InvoiceRecord>();
  for (const inv of existing) {
    byId.set(inv.invoice_id, inv);
  }
  for (const inv of imported) {
    byId.set(inv.invoice_id, inv);
  }
  return Array.from(byId.values());
}