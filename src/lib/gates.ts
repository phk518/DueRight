import type { AssumptionsConfig, FactEntry, InvoiceRecord, SupplierProfile } from "../types";
import { getFact, isUsable } from "../data/facts";
import { diffDaysIso } from "./dates";
import { calculateInterest } from "./interest";
import { getResidual, getStatutoryDueDate } from "./portfolio";

export type GateId =
  | "G1_TIER"
  | "G2_ACTIVITY"
  | "G3_UDYAM_DATE"
  | "G4_DUE_PASSED"
  | "G5_NO_OBJECTION";

export interface GateResult {
  id: GateId;
  passed: boolean;
  pendingVerification?: boolean;
  reason: string;
}

export type OperationalHold = "PAID" | "DISPUTE_HOLD" | "PTP_ACTIVE" | null;

export interface ComplianceEvaluation {
  gates: GateResult[];
  allGatesPassed: boolean;
  tier1Allowed: boolean;
  tier1BlockReason: string | null;
  tier2Allowed: boolean;
  tier2BlockReason: string | null;
  statutoryRatePct: number | null;
  daysPastStatutoryDue: number;
  statutoryDueDate: string | null;
  accruedInterestInr: number | null;
  operationalHold: OperationalHold;
  holdReason: string | null;
  amendmentNote: string | null;
  hasUnverifiedGateFact: boolean;
}

export function evaluateGates(
  invoice: InvoiceRecord,
  supplier: SupplierProfile,
  asOf: string,
  facts: Map<string, FactEntry>,
): GateResult[] {
  const results: GateResult[] = [];

  // G1_TIER: supplier tier is Micro or Small
  const tierOk = supplier.udyamTier === "Micro" || supplier.udyamTier === "Small";
  results.push({
    id: "G1_TIER",
    passed: tierOk,
    reason: tierOk
      ? `Supplier tier is ${supplier.udyamTier} (eligible)`
      : `Supplier tier is ${supplier.udyamTier} (only Micro and Small qualify)`,
  });

  // G2_ACTIVITY: Manufacturing or Service (not Trading), using fact trader_exclusion
  const traderFactUsable = isUsable("trader_exclusion", facts);
  if (!traderFactUsable) {
    results.push({
      id: "G2_ACTIVITY",
      passed: false,
      pendingVerification: true,
      reason: "Pending verification: trader_exclusion fact is unverified",
    });
  } else {
    const activityOk =
      supplier.activity === "Manufacturing" || supplier.activity === "Service";
    results.push({
      id: "G2_ACTIVITY",
      passed: activityOk,
      reason: activityOk
        ? `Supplier activity is ${supplier.activity} (eligible)`
        : "Retail/wholesale trading is outside MSMED delayed-payment protection",
    });
  }

  // G3_UDYAM_DATE: supplier Udyam registration date <= invoice acceptance_date
  const udyamFactUsable = isUsable("udyam_before_supply", facts);
  if (!udyamFactUsable) {
    results.push({
      id: "G3_UDYAM_DATE",
      passed: false,
      pendingVerification: true,
      reason: "Pending verification: udyam_before_supply fact is unverified",
    });
  } else if (!invoice.acceptance_date) {
    results.push({
      id: "G3_UDYAM_DATE",
      passed: false,
      reason: "Invoice acceptance date is missing",
    });
  } else if (!supplier.udyamRegistrationDate) {
    results.push({
      id: "G3_UDYAM_DATE",
      passed: false,
      reason: "Supplier Udyam registration date is missing",
    });
  } else {
    const diff = diffDaysIso(invoice.acceptance_date, supplier.udyamRegistrationDate);
    const dateOk = diff >= 0;
    results.push({
      id: "G3_UDYAM_DATE",
      passed: dateOk,
      reason: dateOk
        ? `Udyam registered (${supplier.udyamRegistrationDate}) on or before acceptance (${invoice.acceptance_date})`
        : `Udyam registered (${supplier.udyamRegistrationDate}) after acceptance (${invoice.acceptance_date})`,
    });
  }

  // G4_DUE_PASSED: acceptance date present and asOf > statutory_due_date
  const { statutoryDueDate } = getStatutoryDueDate(invoice, facts);
  if (!invoice.acceptance_date || !statutoryDueDate) {
    results.push({
      id: "G4_DUE_PASSED",
      passed: false,
      reason: "Acceptance date is required to establish the statutory due date",
    });
  } else {
    const daysPast = diffDaysIso(asOf, statutoryDueDate);
    const duePassed = daysPast > 0;
    results.push({
      id: "G4_DUE_PASSED",
      passed: duePassed,
      reason: duePassed
        ? `Statutory due date (${statutoryDueDate}) passed ${daysPast} day${daysPast === 1 ? "" : "s"} ago`
        : `Statutory due date (${statutoryDueDate}) has not passed yet`,
    });
  }

  // G5_NO_OBJECTION: written_objection_open is false
  const noObj = !invoice.written_objection_open;
  results.push({
    id: "G5_NO_OBJECTION",
    passed: noObj,
    reason: noObj
      ? "No open written objection"
      : "Open written objection pauses statutory escalation",
  });

  return results;
}

export function getOperationalHold(
  invoice: InvoiceRecord,
  asOf: string,
): { hold: OperationalHold; reason: string | null } {
  const residual = getResidual(invoice);
  if (invoice.status === "PAID" || residual <= 0) {
    return { hold: "PAID", reason: "Invoice is already paid" };
  }
  if (invoice.written_objection_open) {
    return {
      hold: "DISPUTE_HOLD",
      reason: "Buyer flagged a written objection; reminders paused",
    };
  }
  if (invoice.ptp_date && diffDaysIso(invoice.ptp_date, asOf) >= 0) {
    return {
      hold: "PTP_ACTIVE",
      reason: `Active Promise-to-Pay until ${invoice.ptp_date}; reminders paused`,
    };
  }
  return { hold: null, reason: null };
}

export function evaluateCompliance(
  invoice: InvoiceRecord,
  supplier: SupplierProfile,
  asOf: string,
  facts: Map<string, FactEntry>,
  assumptions: AssumptionsConfig,
): ComplianceEvaluation {
  const gates = evaluateGates(invoice, supplier, asOf, facts);
  const allGatesPassed = gates.every((g) => g.passed);
  const hasUnverifiedGateFact = gates.some((g) => g.pendingVerification === true);
  const { statutoryDueDate } = getStatutoryDueDate(invoice, facts);
  const daysPastStatutoryDue = statutoryDueDate
    ? diffDaysIso(asOf, statutoryDueDate)
    : 0;

  const bankRateFact = getFact("bank_rate_pct", facts);
  const multFact = getFact("msmed_s16_interest_multiple", facts);
  const rateFactsUsable =
    isUsable("bank_rate_pct", facts) &&
    isUsable("msmed_s16_interest_multiple", facts) &&
    typeof bankRateFact?.value === "number" &&
    typeof multFact?.value === "number";

  const statutoryRatePct = rateFactsUsable
    ? (bankRateFact.value as number) * (multFact.value as number)
    : null;

  let tier1Allowed = false;
  let tier1BlockReason: string | null = null;
  if (!allGatesPassed) {
    const firstFail = gates.find((g) => !g.passed);
    tier1BlockReason = firstFail?.reason ?? "Statutory eligibility gates not met";
  } else if (!rateFactsUsable || statutoryRatePct === null) {
    tier1BlockReason = "RBI bank rate or Section 16 multiple fact is unverified";
  } else {
    tier1Allowed = true;
  }

  const taxFactUsable = isUsable("it25_s37_2_g", facts);
  const buyerTypeEligible = assumptions.taxAdvisoryBuyerTypes.includes(
    invoice.buyer_entity_type,
  );

  let tier2Allowed = false;
  let tier2BlockReason: string | null = null;
  if (!tier1Allowed) {
    tier2BlockReason = tier1BlockReason;
  } else if (!buyerTypeEligible) {
    tier2BlockReason = `Buyer type (${invoice.buyer_entity_type}) is outside configured tax advisory types (Design assumption)`;
  } else if (!taxFactUsable) {
    tier2BlockReason = "Income-tax Act 2025 s.37(2)(g) fact is unverified";
  } else {
    tier2Allowed = true;
  }

  const residual = getResidual(invoice);
  const accruedInterestInr =
    tier1Allowed && statutoryRatePct !== null && daysPastStatutoryDue > 0
      ? calculateInterest(residual, daysPastStatutoryDue, statutoryRatePct)
      : null;

  const { hold, reason } = getOperationalHold(invoice, asOf);

  const amendmentNote = isUsable("msmed_amend_2026", facts)
    ? "MSMED (Amendment) Act 2026: Sections 8-10 not yet notified"
    : null;

  return {
    gates,
    allGatesPassed,
    tier1Allowed,
    tier1BlockReason,
    tier2Allowed,
    tier2BlockReason,
    statutoryRatePct,
    daysPastStatutoryDue,
    statutoryDueDate,
    accruedInterestInr,
    operationalHold: hold,
    holdReason: reason,
    amendmentNote,
    hasUnverifiedGateFact,
  };
}