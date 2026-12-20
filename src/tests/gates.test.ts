import { describe, expect, it } from "vitest";
import { ASSUMPTIONS, SEED_FACTS } from "../data/facts";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import { SEED_SUPPLIER } from "../data/seedSupplier";
import { parseInvoicesCsvText } from "../lib/csv";
import { evaluateCompliance, evaluateGates, getOperationalHold } from "../lib/gates";
import type { FactEntry } from "../types";

function makeAllVerifiedFacts(): Map<string, FactEntry> {
  const clone = new Map<string, FactEntry>();
  for (const [id, entry] of SEED_FACTS.entries()) {
    clone.set(id, { ...entry, status: "primary" });
  }
  return clone;
}

describe("statutory gates and compliance evaluation", () => {
  const parsed = parseInvoicesCsvText(SEED_INVOICES_CSV);
  const byId = new Map(parsed.invoices.map((inv) => [inv.invoice_id, inv]));
  const inv0104 = byId.get("KL/26-27/0104")!;
  const verifiedFacts = makeAllVerifiedFacts();

  it("disables Tier 1 and Tier 2 out-of-the-box with seed facts (udyam_before_supply unverified)", () => {
    const res = evaluateCompliance(inv0104, SEED_SUPPLIER, "2026-12-30", SEED_FACTS, ASSUMPTIONS);
    const g3 = res.gates.find((g) => g.id === "G3_UDYAM_DATE");
    expect(g3?.passed).toBe(false);
    expect(g3?.pendingVerification).toBe(true);
    expect(res.hasUnverifiedGateFact).toBe(true);
    expect(res.tier1Allowed).toBe(false);
    expect(res.tier2Allowed).toBe(false);
    expect(res.accruedInterestInr).toBeNull();
  });

  it("passes all 5 gates and enables Tier 1 and Tier 2 with mock verified facts", () => {
    const res = evaluateCompliance(inv0104, SEED_SUPPLIER, "2026-12-30", verifiedFacts, ASSUMPTIONS);
    expect(res.allGatesPassed).toBe(true);
    expect(res.tier1Allowed).toBe(true);
    expect(res.tier2Allowed).toBe(true);
    expect(res.statutoryRatePct).toBe(18.75);
    expect(res.accruedInterestInr).toBe(1132.81);
  });

  it("fails each gate independently", () => {
    // G1_TIER
    const g1 = evaluateGates(
      inv0104,
      { ...SEED_SUPPLIER, udyamTier: "Medium" },
      "2026-12-30",
      verifiedFacts,
    );
    expect(g1.find((g) => g.id === "G1_TIER")?.passed).toBe(false);
    expect(g1.filter((g) => g.id !== "G1_TIER").every((g) => g.passed)).toBe(true);

    // G2_ACTIVITY
    const g2 = evaluateGates(
      inv0104,
      { ...SEED_SUPPLIER, activity: "Trading" },
      "2026-12-30",
      verifiedFacts,
    );
    expect(g2.find((g) => g.id === "G2_ACTIVITY")?.passed).toBe(false);
    expect(g2.filter((g) => g.id !== "G2_ACTIVITY").every((g) => g.passed)).toBe(true);

    // G3_UDYAM_DATE
    const g3 = evaluateGates(
      inv0104,
      { ...SEED_SUPPLIER, udyamRegistrationDate: "2026-12-05" },
      "2026-12-30",
      verifiedFacts,
    );
    expect(g3.find((g) => g.id === "G3_UDYAM_DATE")?.passed).toBe(false);
    expect(g3.filter((g) => g.id !== "G3_UDYAM_DATE").every((g) => g.passed)).toBe(true);

    // G4_DUE_PASSED
    const inv0101 = byId.get("KL/26-27/0101")!;
    const g4 = evaluateGates(inv0101, SEED_SUPPLIER, "2026-12-30", verifiedFacts);
    expect(g4.find((g) => g.id === "G4_DUE_PASSED")?.passed).toBe(false);
    expect(g4.filter((g) => g.id !== "G4_DUE_PASSED").every((g) => g.passed)).toBe(true);

    // G5_NO_OBJECTION
    const inv0099 = byId.get("KL/26-27/0099")!;
    const g5 = evaluateGates(inv0099, SEED_SUPPLIER, "2026-12-30", verifiedFacts);
    expect(g5.find((g) => g.id === "G5_NO_OBJECTION")?.passed).toBe(false);
    expect(g5.filter((g) => g.id !== "G5_NO_OBJECTION").every((g) => g.passed)).toBe(true);
  });

  it("blocks Tier 2 for Proprietorship buyers while allowing Tier 1", () => {
    const inv0095 = byId.get("KL/26-27/0095")!;
    const res = evaluateCompliance(inv0095, SEED_SUPPLIER, "2026-12-30", verifiedFacts, ASSUMPTIONS);
    expect(res.tier1Allowed).toBe(true);
    expect(res.tier2Allowed).toBe(false);
  });

  it("detects PAID, DISPUTE_HOLD, and PTP_ACTIVE operational holds", () => {
    expect(getOperationalHold(byId.get("KL/26-27/0085")!, "2026-12-30").hold).toBe("PAID");
    expect(getOperationalHold(byId.get("KL/26-27/0099")!, "2026-12-30").hold).toBe("DISPUTE_HOLD");
    expect(getOperationalHold(byId.get("KL/26-27/0100")!, "2026-12-30").hold).toBe("PTP_ACTIVE");
    expect(getOperationalHold(inv0104, "2026-12-30").hold).toBeNull();
  });
});