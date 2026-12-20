import type { StageId, WorkflowStageConfig } from "../types";
import type { RiskBand } from "./risk";

const STAGE_ORDER: readonly StageId[] = ["T-3", "DUE", "PLUS_7", "PLUS_15"];

export interface StageValidationResult {
  valid: boolean;
  error: string | null;
}

export function getOrderedStages(
  stages: readonly WorkflowStageConfig[],
): WorkflowStageConfig[] {
  const byId = new Map(stages.map((s) => [s.id, s]));
  return STAGE_ORDER.map((id) => byId.get(id)).filter(
    (s): s is WorkflowStageConfig => s !== undefined,
  );
}

export function validateStageOffsets(
  stages: readonly WorkflowStageConfig[],
): StageValidationResult {
  const ordered = getOrderedStages(stages);
  if (ordered.length !== STAGE_ORDER.length) {
    return { valid: false, error: "All four workflow stages must be configured." };
  }
  for (let i = 1; i < ordered.length; i += 1) {
    if (ordered[i].offsetDays <= ordered[i - 1].offsetDays) {
      return {
        valid: false,
        error: `Stage offsets must be strictly increasing (${ordered[i - 1].id}: ${ordered[i - 1].offsetDays} must be less than ${ordered[i].id}: ${ordered[i].offsetDays}).`,
      };
    }
  }
  return { valid: true, error: null };
}

export interface StageWindow {
  stage: WorkflowStageConfig;
  minDays: number;
  maxDays: number;
}

export function getStageWindows(
  stages: readonly WorkflowStageConfig[],
): StageWindow[] {
  const ordered = getOrderedStages(stages);
  return ordered.map((stage, idx) => {
    const next = ordered[idx + 1];
    return {
      stage,
      minDays: stage.offsetDays,
      maxDays: next ? next.offsetDays - 1 : Number.POSITIVE_INFINITY,
    };
  });
}

export function getRecommendedStage(
  daysFromDue: number,
  band: RiskBand,
  stages: readonly WorkflowStageConfig[],
): WorkflowStageConfig | null {
  if (band === "PAID") return null;
  const validation = validateStageOffsets(stages);
  if (!validation.valid) return null;

  const windows = getStageWindows(stages);
  for (const w of windows) {
    if (daysFromDue >= w.minDays && daysFromDue <= w.maxDays) {
      if (!w.stage.enabled) return null;
      if (w.stage.highRiskOnly && band !== "HIGH") return null;
      return w.stage;
    }
  }
  return null;
}