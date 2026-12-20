import { describe, expect, it } from "vitest";
import { calculateInterest } from "../lib/interest";

describe("calculateInterest (pure, independent of gates)", () => {
  it("matches golden values for invoices 0103 and 0104 at 18.75%", () => {
    expect(calculateInterest(75000, 7, 18.75)).toBe(273.44);
    expect(calculateInterest(145000, 15, 18.75)).toBe(1132.81);
  });

  it("returns 0 for non-positive residual, days, or rate", () => {
    expect(calculateInterest(0, 10, 18.75)).toBe(0);
    expect(calculateInterest(75000, 0, 18.75)).toBe(0);
    expect(calculateInterest(75000, -5, 18.75)).toBe(0);
    expect(calculateInterest(75000, 10, 0)).toBe(0);
  });
});