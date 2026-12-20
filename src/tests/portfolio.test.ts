import { describe, expect, it } from "vitest";
import { ASSUMPTIONS, SEED_FACTS } from "../data/facts";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import { parseInvoicesCsvText } from "../lib/csv";
import { summarizePortfolio } from "../lib/portfolio";

describe("portfolio summary and DSO (golden as-of 2026-12-30)", () => {
  const parsed = parseInvoicesCsvText(SEED_INVOICES_CSV);
  const summary = summarizePortfolio(parsed.invoices, "2026-12-30", SEED_FACTS, ASSUMPTIONS);

  it("matches section 5.2 open, overdue, ageing, and risk mix totals", () => {
    expect(summary.openCount).toBe(18);
    expect(summary.openArInr).toBe(1876500);
    expect(summary.overdueArInr).toBe(1014000);

    expect(summary.ageing.Current.amountInr).toBe(862500);
    expect(summary.ageing.Current.count).toBe(9);
    expect(summary.ageing["1-15"].amountInr).toBe(605000);
    expect(summary.ageing["1-15"].count).toBe(6);
    expect(summary.ageing["16-30"].amountInr).toBe(144000);
    expect(summary.ageing["16-30"].count).toBe(2);
    expect(summary.ageing["30+"].amountInr).toBe(265000);
    expect(summary.ageing["30+"].count).toBe(1);

    expect(summary.riskMix.HIGH).toBe(6);
    expect(summary.riskMix.MEDIUM).toBe(8);
    expect(summary.riskMix.LOW).toBe(4);
  });

  it("identifies the 6 open invoices above 1,00,000 residual and 0097 residual 80,000", () => {
    const above1L = summary.scoredInvoices
      .filter((s) => s.isOpen && s.residualInr > 100000)
      .map((s) => s.invoice.invoice_id)
      .sort();
    expect(above1L).toEqual([
      "KL/26-27/0089",
      "KL/26-27/0101",
      "KL/26-27/0104",
      "KL/26-27/0105",
      "KL/26-27/0107",
      "KL/26-27/0108",
    ]);

    const inv0097 = summary.scoredInvoices.find((s) => s.invoice.invoice_id === "KL/26-27/0097");
    expect(inv0097?.residualInr).toBe(80000);
  });

  it("matches section 11.1 golden 90-day DSO (93.7)", () => {
    expect(summary.creditSalesWindowInr).toBe(1802500);
    expect(summary.dsoDays).toBe(93.7);
  });
});