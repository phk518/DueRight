import { describe, expect, it } from "vitest";
import { ASSUMPTIONS } from "../data/facts";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import { parseInvoicesCsvText } from "../lib/csv";
import { computePortfolioMedian, round1, scoreFromInputs, scoreInvoice } from "../lib/risk";

describe("round1", () => {
  it("matches golden rounding edge cases", () => {
    expect(round1(66.952)).toBe(67.0);
    expect(round1(35.57)).toBe(35.6);
  });
});

describe("risk scoring (golden 20 seed invoices as-of 2026-12-30)", () => {
  const parsed = parseInvoicesCsvText(SEED_INVOICES_CSV);
  const median = computePortfolioMedian(parsed.invoices, ASSUMPTIONS);
  const byId = new Map(parsed.invoices.map((inv) => [inv.invoice_id, inv]));

  const golden: Array<[string, number, "HIGH" | "MEDIUM" | "LOW" | "PAID"]> = [
    ["KL/26-27/0089", 90.2, "HIGH"],
    ["KL/26-27/0104", 72.5, "HIGH"],
    ["KL/26-27/0101", 69.3, "HIGH"],
    ["KL/26-27/0095", 67.1, "HIGH"],
    ["KL/26-27/0108", 67.0, "HIGH"],
    ["KL/26-27/0103", 66.1, "HIGH"],
    ["KL/26-27/0097", 63.4, "MEDIUM"],
    ["KL/26-27/0102", 60.7, "MEDIUM"],
    ["KL/26-27/0107", 43.3, "MEDIUM"],
    ["KL/26-27/0105", 42.8, "MEDIUM"],
    ["KL/26-27/0109", 40.3, "MEDIUM"],
    ["KL/26-27/0100", 37.5, "MEDIUM"],
    ["KL/26-27/0099", 36.6, "MEDIUM"],
    ["KL/26-27/0106", 35.6, "MEDIUM"],
    ["KL/26-27/0111", 22.1, "LOW"],
    ["KL/26-27/0110", 8.4, "LOW"],
    ["KL/26-27/0113", 5.7, "LOW"],
    ["KL/26-27/0112", 5.6, "LOW"],
    ["KL/26-27/0085", 0.0, "PAID"],
    ["KL/26-27/0091", 0.0, "PAID"],
  ];

  it("computes portfolio median 75000 for seed data", () => {
    expect(median).toBe(75000);
  });

  it.each(golden)("scores %s as %s (%s)", (invoiceId, expectedScore, expectedBand) => {
    const inv = byId.get(invoiceId);
    expect(inv).toBeDefined();
    const res = scoreInvoice(inv!, "2026-12-30", median);
    expect(res.score).toBe(expectedScore);
    expect(res.band).toBe(expectedBand);
  });

  it("handles new buyer, thin-history shrinkage (n=1, n=2), ratio cap, and delay cap", () => {
    const newBuyerNormal = scoreFromInputs(
      {
        status: "OPEN",
        pastInvoiceCount: 0,
        avgPastDelayDays: 0,
        lateInvoiceShare: 0,
        invoiceAmountInr: 75000,
        buyerAvgInvoiceInr: 0,
        daysFromDue: -5,
      },
      75000,
    );
    expect(newBuyerNormal.score).toBe(22.1);
    expect(newBuyerNormal.band).toBe("LOW");

    const thinN1 = scoreFromInputs(
      {
        status: "OPEN",
        pastInvoiceCount: 1,
        avgPastDelayDays: 20,
        lateInvoiceShare: 1.0,
        invoiceAmountInr: 60000,
        buyerAvgInvoiceInr: 60000,
        daysFromDue: -3,
      },
      75000,
    );
    expect(thinN1.score).toBe(35.6);
    expect(thinN1.band).toBe("MEDIUM");

    const thinN2 = scoreFromInputs(
      {
        status: "OPEN",
        pastInvoiceCount: 2,
        avgPastDelayDays: 14,
        lateInvoiceShare: 0.5,
        invoiceAmountInr: 75000,
        buyerAvgInvoiceInr: 75000,
        daysFromDue: 0,
      },
      75000,
    );
    expect(thinN2.dEff).toBeCloseTo(12, 5);
    expect(thinN2.sEff).toBeCloseTo(0.45, 5);
    expect(thinN2.score).toBe(35.5);

    const cappedOutlier = scoreFromInputs(
      {
        status: "OPEN",
        pastInvoiceCount: 10,
        avgPastDelayDays: 120,
        lateInvoiceShare: 1.0,
        invoiceAmountInr: 500000,
        buyerAvgInvoiceInr: 50000,
        daysFromDue: 90,
      },
      75000,
    );
    expect(cappedOutlier.delayPts).toBe(35);
    expect(cappedOutlier.sharePts).toBe(30);
    expect(cappedOutlier.sizePts).toBe(15);
    expect(cappedOutlier.duePts).toBe(20);
    expect(cappedOutlier.score).toBe(100.0);
    expect(cappedOutlier.band).toBe("HIGH");
  });
});