import { describe, expect, it } from "vitest";
import { addDaysIso, diffDaysIso, formatDateDisplay, isValidIsoDate } from "../lib/dates";

describe("dates (UTC date-only math)", () => {
  it("computes day differences across month and year boundaries", () => {
    expect(diffDaysIso("2027-01-02", "2026-12-30")).toBe(3);
    expect(diffDaysIso("2026-12-30", "2027-01-02")).toBe(-3);
    expect(diffDaysIso("2026-03-01", "2026-02-28")).toBe(1);
    expect(diffDaysIso("2024-03-01", "2024-02-28")).toBe(2);
    expect(diffDaysIso("2026-12-30", "2026-09-26")).toBe(95);
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysIso("2026-11-30", 15)).toBe("2026-12-15");
    expect(addDaysIso("2026-11-20", 45)).toBe("2027-01-04");
    expect(addDaysIso("2026-12-30", -3)).toBe("2026-12-27");
  });

  it("validates ISO dates and rejects impossible calendar dates", () => {
    expect(isValidIsoDate("2026-12-30")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("30-12-2026")).toBe(false);
  });

  it("formats display dates as DD MMM YYYY", () => {
    expect(formatDateDisplay("2026-12-30")).toBe("30 Dec 2026");
    expect(formatDateDisplay("2027-01-04")).toBe("04 Jan 2027");
    expect(formatDateDisplay(null)).toBe("-");
  });
});