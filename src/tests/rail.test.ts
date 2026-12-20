import { describe, expect, it } from "vitest";
import { SEED_FACTS } from "../data/facts";
import { resolvePaymentRail } from "../lib/rail";
import type { FactEntry } from "../types";

function makeVerifiedFacts(): Map<string, FactEntry> {
  const clone = new Map<string, FactEntry>();
  for (const [id, entry] of SEED_FACTS.entries()) {
    clone.set(id, { ...entry, status: "primary" });
  }
  return clone;
}

describe("payment rail router", () => {
  const verifiedFacts = makeVerifiedFacts();

  it("handles PAID and UPI/NEFT/RTGS boundaries when rtgs_min_inr is verified", () => {
    expect(resolvePaymentRail(0, verifiedFacts).primary).toBe("PAID");

    const at100k = resolvePaymentRail(100000, verifiedFacts);
    expect(at100k.primary).toBe("UPI");
    expect(at100k.upiEnabled).toBe(true);
    expect(at100k.showBankTransfer).toBe(true);

    const at100kPlus1 = resolvePaymentRail(100001, verifiedFacts);
    expect(at100kPlus1.primary).toBe("NEFT");
    expect(at100kPlus1.upiEnabled).toBe(false);
    expect(at100kPlus1.upiDisabledTooltip).toContain("1,00,000");

    const at199999 = resolvePaymentRail(199999, verifiedFacts);
    expect(at199999.primary).toBe("NEFT");
    expect(at199999.upiEnabled).toBe(false);

    const at200k = resolvePaymentRail(200000, verifiedFacts);
    expect(at200k.primary).toBe("RTGS");
    expect(at200k.upiEnabled).toBe(false);
  });

  it("uses neutral NEFT or RTGS label above 1,00,000 when rtgs_min_inr is unverified", () => {
    const decision = resolvePaymentRail(215000, SEED_FACTS);
    expect(decision.primary).toBe("NEFT_OR_RTGS");
    expect(decision.primaryLabel).toBe("NEFT or RTGS");
    expect(decision.rtgsMinVerified).toBe(false);
    expect(decision.upiEnabled).toBe(false);
  });
});