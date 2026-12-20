import type { AssumptionsConfig, InvoiceRecord, InvoiceStatus } from "../types";
import { diffDaysIso } from "./dates";
import { RISK_CONFIG, type RiskConfig } from "./riskConfig";

export type RiskBand = "LOW" | "MEDIUM" | "HIGH" | "PAID";

export type ReasonCodeId =
  | "CHRONIC_DELAY"
  | "MOD_DELAY"
  | "FREQUENT_LATE"
  | "OCCASIONAL_LATE"
  | "LARGE_INVOICE"
  | "DUE_SOON"
  | "OVERDUE_NOW"
  | "NEW_BUYER"
  | "CLEAN_HISTORY";

export interface RiskReason {
  code: ReasonCodeId;
  text: string;
  points: number;
}

export interface RiskInputs {
  status: InvoiceStatus;
  pastInvoiceCount: number;
  avgPastDelayDays: number;
  lateInvoiceShare: number;
  invoiceAmountInr: number;
  buyerAvgInvoiceInr: number;
  daysFromDue: number;
}

export interface RiskResult {
  score: number;
  band: RiskBand;
  delayPts: number;
  sharePts: number;
  sizePts: number;
  duePts: number;
  dEff: number;
  sEff: number;
  ratio: number;
  daysFromDue: number;
  reasons: RiskReason[];
  topReasons: RiskReason[];
  recommendedAction: string;
}

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function round1(x: number): number {
  return Math.floor(x * 10 + 0.5 + 1e-9) / 10;
}

export function computePortfolioMedian(
  invoices: readonly InvoiceRecord[],
  assumptions: AssumptionsConfig,
): number {
  const valid = invoices
    .map((inv) => inv.invoice_amount_inr)
    .filter((amt) => Number.isFinite(amt) && amt > 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return assumptions.fallbackMedianInvoiceInr;
  }

  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) {
    return valid[mid];
  }
  return (valid[mid - 1] + valid[mid]) / 2;
}

export function getRecommendedAction(
  band: RiskBand,
  daysFromDue: number,
  ratio: number,
): string {
  if (band === "PAID") return "No action (paid)";
  if (band === "HIGH") {
    const base =
      daysFromDue <= 0
        ? "Send courtesy nudge now"
        : "Phone call + offer a payment date";
    if (ratio >= 1.5) {
      return `${base}; Suggest staged payment across separate days`;
    }
    return base;
  }
  if (band === "MEDIUM") {
    return "Standard reminder at due date";
  }
  return "No extra action";
}

export function scoreFromInputs(
  inputs: RiskInputs,
  portfolioMedianInr: number,
  config: RiskConfig = RISK_CONFIG,
): RiskResult {
  if (inputs.status === "PAID") {
    return {
      score: 0.0,
      band: "PAID",
      delayPts: 0,
      sharePts: 0,
      sizePts: 0,
      duePts: 0,
      dEff: 0,
      sEff: 0,
      ratio: 0,
      daysFromDue: inputs.daysFromDue,
      reasons: [],
      topReasons: [],
      recommendedAction: getRecommendedAction("PAID", inputs.daysFromDue, 0),
    };
  }

  const n = Math.max(0, inputs.pastInvoiceCount);
  const w = Math.min(1, n / config.priors.minClosedInvoices);
  const dEff = w * inputs.avgPastDelayDays + (1 - w) * config.priors.delayDays;
  const sEff = w * inputs.lateInvoiceShare + (1 - w) * config.priors.lateShare;

  const avgAmt =
    n > 0 && inputs.buyerAvgInvoiceInr > config.priors.minBuyerAvgInr
      ? inputs.buyerAvgInvoiceInr
      : portfolioMedianInr;

  const ratio = avgAmt > 0 ? inputs.invoiceAmountInr / avgAmt : 1;

  const delayPts =
    (config.weights.delay *
      clamp(dEff, config.caps.delayMinDays, config.caps.delayMaxDays)) /
    config.caps.delayMaxDays;

  const sharePts =
    config.weights.share * clamp(sEff, config.caps.shareMin, config.caps.shareMax);

  const sizePts =
    config.weights.size *
    clamp((ratio - config.caps.ratioMin) / config.caps.ratioSpan, 0, 1);

  const dd = inputs.daysFromDue;
  let duePts = 0;
  if (dd <= config.caps.duePreWindowDays) {
    duePts = 0;
  } else if (dd <= 0) {
    duePts =
      (config.caps.duePreMaxPts * (dd - config.caps.duePreWindowDays)) /
      Math.abs(config.caps.duePreWindowDays);
  } else {
    duePts =
      config.caps.duePreMaxPts +
      (config.caps.overdueExtraMaxPts * Math.min(dd, config.caps.overdueMaxDays)) /
        config.caps.overdueMaxDays;
  }

  const score = round1(delayPts + sharePts + sizePts + duePts);
  const band: RiskBand =
    score < config.thresholds.lowMaxExclusive
      ? "LOW"
      : score < config.thresholds.mediumMaxExclusive
        ? "MEDIUM"
        : "HIGH";

  const reasons: RiskReason[] = [];

  if (dEff >= 15) {
    reasons.push({
      code: "CHRONIC_DELAY",
      text: `Usually pays ${Math.round(dEff)} days late`,
      points: delayPts,
    });
  } else if (dEff >= 5) {
    reasons.push({
      code: "MOD_DELAY",
      text: `Typically pays about ${Math.round(dEff)} days after due date`,
      points: delayPts,
    });
  }

  if (sEff >= 0.5) {
    const k = Math.round(inputs.lateInvoiceShare * n);
    const text =
      n < 3
        ? "Limited history; late-payment rate is elevated"
        : `Paid ${k} of last ${n} invoices late`;
    reasons.push({
      code: "FREQUENT_LATE",
      text,
      points: sharePts,
    });
  } else if (sEff >= 0.25) {
    const k = Math.round(inputs.lateInvoiceShare * n);
    const text =
      n < 3
        ? "Limited history; occasional late payments expected"
        : `Paid ${k} of last ${n} invoices late`;
    reasons.push({
      code: "OCCASIONAL_LATE",
      text,
      points: sharePts,
    });
  }

  if (ratio >= 1.5) {
    reasons.push({
      code: "LARGE_INVOICE",
      text: `This invoice is ${round1(ratio)}x their usual order`,
      points: sizePts,
    });
  }

  if (dd > 0) {
    reasons.push({
      code: "OVERDUE_NOW",
      text: `Currently ${dd} day${dd === 1 ? "" : "s"} overdue`,
      points: duePts,
    });
  } else if (dd > config.caps.duePreWindowDays) {
    reasons.push({
      code: "DUE_SOON",
      text: dd === 0 ? "Due today" : `Due in ${Math.abs(dd)} day${Math.abs(dd) === 1 ? "" : "s"}`,
      points: duePts,
    });
  }

  if (n < 3) {
    reasons.push({
      code: "NEW_BUYER",
      text: "Limited payment history; using portfolio averages",
      points: 0.1,
    });
  }

  if (sharePts < 5 && delayPts < 5) {
    reasons.push({
      code: "CLEAN_HISTORY",
      text: "Clean payment history with minimal past delays",
      points: 0,
    });
  }

  const sortedReasons = [...reasons].sort((a, b) => b.points - a.points);
  const topReasons = sortedReasons.slice(0, 3);

  return {
    score,
    band,
    delayPts,
    sharePts,
    sizePts,
    duePts,
    dEff,
    sEff,
    ratio,
    daysFromDue: dd,
    reasons: sortedReasons,
    topReasons,
    recommendedAction: getRecommendedAction(band, dd, ratio),
  };
}

export function scoreInvoice(
  invoice: InvoiceRecord,
  asOf: string,
  portfolioMedianInr: number,
  config: RiskConfig = RISK_CONFIG,
): RiskResult {
  const daysFromDue = diffDaysIso(asOf, invoice.due_date);
  return scoreFromInputs(
    {
      status: invoice.status,
      pastInvoiceCount: invoice.past_invoice_count,
      avgPastDelayDays: invoice.buyer_avg_past_delay_days,
      lateInvoiceShare: invoice.buyer_late_invoice_share,
      invoiceAmountInr: invoice.invoice_amount_inr,
      buyerAvgInvoiceInr: invoice.buyer_avg_invoice_inr,
      daysFromDue,
    },
    portfolioMedianInr,
    config,
  );
}