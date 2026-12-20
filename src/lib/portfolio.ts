import type { AssumptionsConfig, FactEntry, InvoiceRecord } from "../types";
import { getFact, isUsable } from "../data/facts";
import { addDaysIso, diffDaysIso } from "./dates";
import { computePortfolioMedian, round1, scoreInvoice, type RiskBand, type RiskResult } from "./risk";
import { RISK_CONFIG, type RiskConfig } from "./riskConfig";

export type AgeingBucketId = "Current" | "1-15" | "16-30" | "30+";

export interface AgeingBucketSummary {
  bucket: AgeingBucketId;
  amountInr: number;
  count: number;
}

export interface BuyerArSummary {
  buyer_id: string;
  buyer_name: string;
  openArInr: number;
  invoiceCount: number;
}

export interface ScoredInvoice {
  invoice: InvoiceRecord;
  isIssued: boolean;
  isOpen: boolean;
  residualInr: number;
  daysFromDue: number;
  effectiveCreditDays: number;
  sec15Capped: boolean;
  statutoryDueDate: string | null;
  ageingBucket: AgeingBucketId | null;
  risk: RiskResult;
}

export interface PortfolioSummary {
  asOf: string;
  portfolioMedianInr: number;
  totalIssuedCount: number;
  notYetIssuedCount: number;
  openCount: number;
  paidCount: number;
  openArInr: number;
  overdueArInr: number;
  creditSalesWindowInr: number;
  dsoWindowDays: number;
  dsoDays: number;
  ageing: Record<AgeingBucketId, AgeingBucketSummary>;
  riskMix: Record<Exclude<RiskBand, "PAID">, number>;
  topBuyers: BuyerArSummary[];
  scoredInvoices: ScoredInvoice[];
}

export function getResidual(invoice: Pick<InvoiceRecord, "invoice_amount_inr" | "amount_paid_inr">): number {
  return Math.max(0, invoice.invoice_amount_inr - invoice.amount_paid_inr);
}

export function getEffectiveCreditDays(
  writtenCreditDays: number,
  facts: Map<string, FactEntry>,
): { days: number; sec15Capped: boolean } {
  const unwrittenFact = getFact("msmed_s15_unwritten_days", facts);
  const writtenMaxFact = getFact("msmed_s15_written_max_days", facts);

  const unwrittenDays =
    isUsable("msmed_s15_unwritten_days", facts) && typeof unwrittenFact?.value === "number"
      ? unwrittenFact.value
      : 15;
  const writtenMaxDays =
    isUsable("msmed_s15_written_max_days", facts) && typeof writtenMaxFact?.value === "number"
      ? writtenMaxFact.value
      : 45;

  if (writtenCreditDays <= 0) {
    return { days: unwrittenDays, sec15Capped: false };
  }
  return {
    days: Math.min(writtenCreditDays, writtenMaxDays),
    sec15Capped: writtenCreditDays > writtenMaxDays,
  };
}

export function getStatutoryDueDate(
  invoice: Pick<InvoiceRecord, "acceptance_date" | "written_credit_days">,
  facts: Map<string, FactEntry>,
): { statutoryDueDate: string | null; effectiveCreditDays: number; sec15Capped: boolean } {
  const { days, sec15Capped } = getEffectiveCreditDays(invoice.written_credit_days, facts);
  if (!invoice.acceptance_date) {
    return { statutoryDueDate: null, effectiveCreditDays: days, sec15Capped };
  }
  return {
    statutoryDueDate: addDaysIso(invoice.acceptance_date, days),
    effectiveCreditDays: days,
    sec15Capped,
  };
}

export function getAgeingBucket(daysFromDue: number): AgeingBucketId {
  if (daysFromDue <= 0) return "Current";
  if (daysFromDue <= 15) return "1-15";
  if (daysFromDue <= 30) return "16-30";
  return "30+";
}

export function summarizePortfolio(
  invoices: readonly InvoiceRecord[],
  asOf: string,
  facts: Map<string, FactEntry>,
  assumptions: AssumptionsConfig,
  riskConfig: RiskConfig = RISK_CONFIG,
): PortfolioSummary {
  const portfolioMedianInr = computePortfolioMedian(invoices, assumptions);
  const dsoWindowDays = assumptions.dsoWindowDays;

  const ageing: Record<AgeingBucketId, AgeingBucketSummary> = {
    Current: { bucket: "Current", amountInr: 0, count: 0 },
    "1-15": { bucket: "1-15", amountInr: 0, count: 0 },
    "16-30": { bucket: "16-30", amountInr: 0, count: 0 },
    "30+": { bucket: "30+", amountInr: 0, count: 0 },
  };

  const riskMix: Record<Exclude<RiskBand, "PAID">, number> = {
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
  };

  const buyerMap = new Map<string, BuyerArSummary>();

  let totalIssuedCount = 0;
  let notYetIssuedCount = 0;
  let openCount = 0;
  let paidCount = 0;
  let openArInr = 0;
  let overdueArInr = 0;
  let creditSalesWindowInr = 0;

  const scoredInvoices: ScoredInvoice[] = invoices.map((invoice) => {
    const daysSinceInvoice = diffDaysIso(asOf, invoice.invoice_date);
    const isIssued = daysSinceInvoice >= 0;
    const residualInr = getResidual(invoice);
    const isOpen = isIssued && invoice.status !== "PAID" && residualInr > 0;
    const daysFromDue = diffDaysIso(asOf, invoice.due_date);
    const { statutoryDueDate, effectiveCreditDays, sec15Capped } = getStatutoryDueDate(invoice, facts);
    const risk = scoreInvoice(invoice, asOf, portfolioMedianInr, riskConfig);

    if (!isIssued) {
      notYetIssuedCount += 1;
      return {
        invoice,
        isIssued: false,
        isOpen: false,
        residualInr,
        daysFromDue,
        effectiveCreditDays,
        sec15Capped,
        statutoryDueDate,
        ageingBucket: null,
        risk,
      };
    }

    totalIssuedCount += 1;

    if (daysSinceInvoice >= 0 && daysSinceInvoice <= dsoWindowDays) {
      creditSalesWindowInr += invoice.invoice_amount_inr;
    }

    if (invoice.status === "PAID" || residualInr === 0) {
      paidCount += 1;
      return {
        invoice,
        isIssued: true,
        isOpen: false,
        residualInr,
        daysFromDue,
        effectiveCreditDays,
        sec15Capped,
        statutoryDueDate,
        ageingBucket: null,
        risk,
      };
    }

    openCount += 1;
    openArInr += residualInr;
    if (daysFromDue > 0) {
      overdueArInr += residualInr;
    }

    const bucket = getAgeingBucket(daysFromDue);
    ageing[bucket].amountInr += residualInr;
    ageing[bucket].count += 1;

    if (risk.band !== "PAID") {
      riskMix[risk.band] += 1;
    }

    const existingBuyer = buyerMap.get(invoice.buyer_id);
    if (existingBuyer) {
      existingBuyer.openArInr += residualInr;
      existingBuyer.invoiceCount += 1;
    } else {
      buyerMap.set(invoice.buyer_id, {
        buyer_id: invoice.buyer_id,
        buyer_name: invoice.buyer_name,
        openArInr: residualInr,
        invoiceCount: 1,
      });
    }

    return {
      invoice,
      isIssued: true,
      isOpen,
      residualInr,
      daysFromDue,
      effectiveCreditDays,
      sec15Capped,
      statutoryDueDate,
      ageingBucket: bucket,
      risk,
    };
  });

  const dsoDays =
    creditSalesWindowInr > 0 ? round1((openArInr / creditSalesWindowInr) * dsoWindowDays) : 0;

  const topBuyers = Array.from(buyerMap.values())
    .sort((a, b) => b.openArInr - a.openArInr)
    .slice(0, 8);

  return {
    asOf,
    portfolioMedianInr,
    totalIssuedCount,
    notYetIssuedCount,
    openCount,
    paidCount,
    openArInr,
    overdueArInr,
    creditSalesWindowInr,
    dsoWindowDays,
    dsoDays,
    ageing,
    riskMix,
    topBuyers,
    scoredInvoices,
  };
}