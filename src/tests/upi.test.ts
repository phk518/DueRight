import { describe, expect, it } from "vitest";
import { SEED_SUPPLIER } from "../data/seedSupplier";
import { buildUpiPayUri } from "../lib/upi";

describe("UPI link builder", () => {
  it("matches the golden UPI URI for invoice 0103 (residual 75000)", () => {
    const uri = buildUpiPayUri({
      vpa: SEED_SUPPLIER.demoVpa,
      payeeName: SEED_SUPPLIER.name,
      invoiceId: "KL/26-27/0103",
      residualInr: 75000,
    });

    expect(uri).toBe(
      "upi://pay?pa=knitloom.demo%40fakebank&pn=KnitLoom%20Apparel%20Works%20(Demo)&tr=KL26270103&tn=Inv%20KL%2F26-27%2F0103&am=75000.00&cu=INR",
    );
    expect(uri).not.toContain("+");
    expect(uri).toContain("am=75000.00");
  });
});