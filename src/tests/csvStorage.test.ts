import { describe, expect, it } from "vitest";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import { parseInvoicesCsvText, REQUIRED_CSV_HEADERS } from "../lib/csv";
import { loadPersistedState } from "../lib/storage";

describe("CSV parser validation", () => {
  it("strips UTF-8 BOM and ignores trailing empty rows", () => {
    const withBomAndTrailing = `\uFEFF${SEED_INVOICES_CSV}\n\n   \n`;
    const res = parseInvoicesCsvText(withBomAndTrailing);
    expect(res.errors).toHaveLength(0);
    expect(res.invoices).toHaveLength(20);
  });

  it("reports missing required columns", () => {
    const badHeaders = REQUIRED_CSV_HEADERS.filter((h) => h !== "due_date").join(",");
    const res = parseInvoicesCsvText(`${badHeaders}\n`);
    expect(res.missingHeaders).toContain("due_date");
    expect(res.invoices).toHaveLength(0);
  });

  it("flags bad ISO dates and duplicate invoice IDs while keeping valid rows", () => {
    const header = REQUIRED_CSV_HEADERS.join(",");
    const validRow =
      "KL/26-27/9001,B01,Buyer One,Company,2026-12-01,2026-12-01,30,2026-12-31,50000,0,OPEN,3,5,0.33,50000,FALSE,,TRUE,FALSE";
    const badDateRow =
      "KL/26-27/9002,B02,Buyer Two,Company,2026-02-30,2026-12-01,30,2026-12-31,50000,0,OPEN,3,5,0.33,50000,FALSE,,TRUE,FALSE";
    const dupRow =
      "KL/26-27/9001,B01,Buyer One,Company,2026-12-02,2026-12-02,30,2027-01-01,60000,0,OPEN,3,5,0.33,50000,FALSE,,TRUE,FALSE";

    const res = parseInvoicesCsvText([header, validRow, badDateRow, dupRow].join("\n"));
    expect(res.invoices).toHaveLength(1);
    expect(res.invoices[0].invoice_id).toBe("KL/26-27/9001");
    expect(res.errors.some((e) => e.field === "invoice_date")).toBe(true);
    expect(res.errors.some((e) => e.field === "invoice_id" && e.message.includes("Duplicate"))).toBe(true);
  });
});

describe("storage fallback", () => {
  it("falls back to seed data when stored JSON is corrupt", () => {
    const fakeStorage = {
      getItem: () => "{not-valid-json",
    };
    const loaded = loadPersistedState(fakeStorage);
    expect(loaded.recoveredFromCorrupt).toBe(true);
    expect(loaded.state.invoices).toHaveLength(20);
    expect(loaded.state.asOf).toBe("2026-12-30");
  });
});