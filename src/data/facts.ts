import rawFacts from "./facts.json";
import rawAssumptions from "./assumptions.json";
import type { AssumptionsConfig, FactBadgeLabel, FactEntry, FactStatus } from "../types";

const VALID_STATUSES: ReadonlySet<FactStatus> = new Set([
  "primary",
  "secondary",
  "assumption",
  "unverified",
  "contradicted",
]);

function normalizeFact(item: unknown): FactEntry | null {
  if (!item || typeof item !== "object") return null;
  const obj = item as Record<string, unknown>;
  if (typeof obj.id !== "string" || typeof obj.statement !== "string") return null;
  const rawStatus = typeof obj.status === "string" ? obj.status : "unverified";
  const status: FactStatus = VALID_STATUSES.has(rawStatus as FactStatus)
    ? (rawStatus as FactStatus)
    : "unverified";
  const rawVal = obj.value;
  const value: number | string | boolean =
    typeof rawVal === "number" || typeof rawVal === "string" || typeof rawVal === "boolean"
      ? rawVal
      : "";

  return {
    id: obj.id,
    topic: typeof obj.topic === "string" ? obj.topic : undefined,
    statement: obj.statement,
    value,
    unit: typeof obj.unit === "string" ? obj.unit : undefined,
    status,
    effective_from: typeof obj.effective_from === "string" ? obj.effective_from : null,
    source_name: typeof obj.source_name === "string" ? obj.source_name : null,
    source_url: typeof obj.source_url === "string" ? obj.source_url : null,
    source_published: typeof obj.source_published === "string" ? obj.source_published : null,
    checked_on: typeof obj.checked_on === "string" ? obj.checked_on : null,
    notes: typeof obj.notes === "string" ? obj.notes : null,
    claim_ref: typeof obj.claim_ref === "string" ? obj.claim_ref : undefined,
  };
}

export function loadFacts(entries: unknown = rawFacts): Map<string, FactEntry> {
  const map = new Map<string, FactEntry>();
  if (!Array.isArray(entries)) return map;
  for (const entry of entries) {
    const normalized = normalizeFact(entry);
    if (normalized) {
      map.set(normalized.id, normalized);
    }
  }
  return map;
}

export const SEED_FACTS: Map<string, FactEntry> = loadFacts(rawFacts);

export const ASSUMPTIONS: AssumptionsConfig = rawAssumptions as AssumptionsConfig;

export function getFact(id: string, facts: Map<string, FactEntry> = SEED_FACTS): FactEntry | null {
  return facts.get(id) ?? null;
}

export function isUsable(id: string, facts: Map<string, FactEntry> = SEED_FACTS): boolean {
  const entry = facts.get(id);
  if (!entry) return false;
  return entry.status === "primary" || entry.status === "secondary";
}

export function badge(id: string, facts: Map<string, FactEntry> = SEED_FACTS): FactBadgeLabel {
  const entry = facts.get(id);
  if (!entry) return "Unverified";
  if (entry.status === "primary") return "Primary";
  if (entry.status === "secondary") return "Secondary";
  return "Unverified";
}