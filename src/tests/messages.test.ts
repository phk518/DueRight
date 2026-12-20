import { describe, expect, it } from "vitest";
import { ASSUMPTIONS, SEED_FACTS } from "../data/facts";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import { SEED_SUPPLIER } from "../data/seedSupplier";
import { parseInvoicesCsvText } from "../lib/csv";
import { buildMessagePreview } from "../lib/messages";
import type { FactEntry } from "../types";

function makeAllVerifiedFacts(): Map<string, FactEntry> {
  const clone = new Map<string, FactEntry>();
  for (const [id, entry] of SEED_FACTS.entries()) {
    clone.set(id, { ...entry, status: "primary" });
  }
  return clone;
}

describe("message templates and compliance gating", () => {
  const parsed = parseInvoicesCsvText(SEED_INVOICES_CSV);
  const byId = new Map(parsed.invoices.map((inv) => [inv.invoice_id, inv]));
  const inv0095 = byId.get("KL/26-27/0095")!;
  const inv0103 = byId.get("KL/26-27/0103")!;
  const inv0104 = byId.get("KL/26-27/0104")!;
  const verifiedFacts = makeAllVerifiedFacts();

  it("keeps WhatsApp messages factual with STOP footer and blocks opted-out buyers", () => {
    const wa0103 = buildMessagePreview(
      "PLUS_7",
      "WhatsApp",
      inv0103,
      SEED_SUPPLIER,
      "2026-12-30",
      verifiedFacts,
      ASSUMPTIONS,
    );
    expect(wa0103.blockedByChannelRule).toBe(false);
    expect(wa0103.body.endsWith("Reply STOP to opt out of invoice reminders.")).toBe(true);
    expect(wa0103.body).not.toContain("Section 16");
    expect(wa0103.body).not.toContain("37(2)(g)");

    const waOptOut = buildMessagePreview(
      "PLUS_7",
      "WhatsApp",
      inv0095,
      SEED_SUPPLIER,
      "2026-12-30",
      verifiedFacts,
      ASSUMPTIONS,
    );
    expect(waOptOut.blockedByChannelRule).toBe(true);
    expect(waOptOut.channelBlockReason).toBe("Opted out of WhatsApp");
  });

  it("hides statutory paragraphs with seed facts and shows them with verified facts", () => {
    const emailSeed = buildMessagePreview(
      "PLUS_15",
      "Email",
      inv0104,
      SEED_SUPPLIER,
      "2026-12-30",
      SEED_FACTS,
      ASSUMPTIONS,
    );
    expect(emailSeed.body).not.toContain("Section 16");
    expect(emailSeed.body).not.toContain("37(2)(g)");
    expect(emailSeed.omittedNotes.length).toBeGreaterThan(0);

    const emailPlus7 = buildMessagePreview(
      "PLUS_7",
      "Email",
      inv0103,
      SEED_SUPPLIER,
      "2026-12-30",
      verifiedFacts,
      ASSUMPTIONS,
    );
    expect(emailPlus7.body).toContain("Section 16");
    expect(emailPlus7.body).toContain("18.75%");
    expect(emailPlus7.body).toContain("273.44");
    expect(emailPlus7.body).not.toContain("37(2)(g)");

    const emailPlus15 = buildMessagePreview(
      "PLUS_15",
      "Email",
      inv0104,
      SEED_SUPPLIER,
      "2026-12-30",
      verifiedFacts,
      ASSUMPTIONS,
    );
    expect(emailPlus15.body).toContain("Section 16");
    expect(emailPlus15.body).toContain("1,132.81");
    expect(emailPlus15.body).toContain("37(2)(g)");
  });
});