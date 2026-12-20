import { describe, expect, it } from "vitest";
import { getRecommendedStage, getStageWindows, validateStageOffsets } from "../lib/stages";
import { DEFAULT_STAGES } from "../lib/storage";
import type { WorkflowStageConfig } from "../types";

describe("workflow stages", () => {
  it("computes default stage windows and enforces high-risk-only for T-3", () => {
    const windows = getStageWindows(DEFAULT_STAGES);
    expect(windows.map((w) => [w.stage.id, w.minDays, w.maxDays])).toEqual([
      ["T-3", -3, -1],
      ["DUE", 0, 6],
      ["PLUS_7", 7, 14],
      ["PLUS_15", 15, Number.POSITIVE_INFINITY],
    ]);

    expect(getRecommendedStage(-3, "HIGH", DEFAULT_STAGES)?.id).toBe("T-3");
    expect(getRecommendedStage(-3, "MEDIUM", DEFAULT_STAGES)).toBeNull();
    expect(getRecommendedStage(0, "LOW", DEFAULT_STAGES)?.id).toBe("DUE");
    expect(getRecommendedStage(7, "MEDIUM", DEFAULT_STAGES)?.id).toBe("PLUS_7");
    expect(getRecommendedStage(15, "HIGH", DEFAULT_STAGES)?.id).toBe("PLUS_15");
    expect(getRecommendedStage(15, "PAID", DEFAULT_STAGES)).toBeNull();
  });

  it("updates windows when offsets are edited and rejects non-increasing offsets", () => {
    const edited: WorkflowStageConfig[] = [
      { ...DEFAULT_STAGES[0], offsetDays: -5 },
      { ...DEFAULT_STAGES[1], offsetDays: 0 },
      { ...DEFAULT_STAGES[2], offsetDays: 10 },
      { ...DEFAULT_STAGES[3], offsetDays: 20 },
    ];
    expect(validateStageOffsets(edited).valid).toBe(true);
    expect(getRecommendedStage(-4, "HIGH", edited)?.id).toBe("T-3");
    expect(getRecommendedStage(9, "MEDIUM", edited)?.id).toBe("DUE");
    expect(getRecommendedStage(10, "MEDIUM", edited)?.id).toBe("PLUS_7");
    expect(getRecommendedStage(20, "HIGH", edited)?.id).toBe("PLUS_15");

    const invalid: WorkflowStageConfig[] = [
      { ...DEFAULT_STAGES[0], offsetDays: 0 },
      { ...DEFAULT_STAGES[1], offsetDays: 0 },
      { ...DEFAULT_STAGES[2], offsetDays: 7 },
      { ...DEFAULT_STAGES[3], offsetDays: 15 },
    ];
    expect(validateStageOffsets(invalid).valid).toBe(false);
    expect(getRecommendedStage(7, "HIGH", invalid)).toBeNull();
  });
});