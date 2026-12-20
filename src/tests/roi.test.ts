import { describe, expect, it } from "vitest";
import { ASSUMPTIONS } from "../data/facts";
import { calculateRoiScenarios } from "../lib/roi";

describe("ROI calculator (golden scenarios at 11.5% bank CC)", () => {
  it("matches 5-day, 10-day, and 15-day golden values", () => {
    const scenarios = calculateRoiScenarios(ASSUMPTIONS);
    expect(scenarios).toHaveLength(3);

    const [s5, s10, s15] = scenarios;

    expect(s5.dsoReductionDays).toBe(5);
    expect(s5.annualCreditSalesInr).toBe(68000000);
    expect(s5.workingCapitalReleasedInr).toBe(931507);
    expect(s5.interestSavedPerYearInr).toBe(107123);
    expect(s5.benefitToCostRatio).toBe(11.2);

    expect(s10.dsoReductionDays).toBe(10);
    expect(s10.workingCapitalReleasedInr).toBe(1863014);
    expect(s10.interestSavedPerYearInr).toBe(214247);

    expect(s15.dsoReductionDays).toBe(15);
    expect(s15.workingCapitalReleasedInr).toBe(2794521);
    expect(s15.interestSavedPerYearInr).toBe(321370);
  });
});