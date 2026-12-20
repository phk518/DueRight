import type { AssumptionsConfig } from "../types";
import { round1 } from "./risk";

export interface RoiInputs {
  revenueInr: number;
  b2bCreditShare: number;
  dsoReductionDays: number;
  annualInterestRatePct: number;
  planPriceInrMonth: number;
}

export interface RoiResult {
  dsoReductionDays: number;
  annualCreditSalesInr: number;
  workingCapitalReleasedInr: number;
  interestSavedPerYearInr: number;
  annualPlanCostInr: number;
  benefitToCostRatio: number;
}

export function calculateRoi(inputs: RoiInputs): RoiResult {
  const revenue = Math.max(0, Number.isFinite(inputs.revenueInr) ? inputs.revenueInr : 0);
  const share = Math.min(1, Math.max(0, Number.isFinite(inputs.b2bCreditShare) ? inputs.b2bCreditShare : 0));
  const days = Math.max(0, Number.isFinite(inputs.dsoReductionDays) ? inputs.dsoReductionDays : 0);
  const ratePct = Math.max(0, Number.isFinite(inputs.annualInterestRatePct) ? inputs.annualInterestRatePct : 0);
  const planMonth = Math.max(0, Number.isFinite(inputs.planPriceInrMonth) ? inputs.planPriceInrMonth : 0);

  const annualCreditSalesInr = revenue * share;
  const releasedExact = (annualCreditSalesInr / 365) * days;
  const interestExact = (releasedExact * ratePct) / 100;
  const annualPlanCostInr = planMonth * 12;
  const ratio = annualPlanCostInr > 0 ? round1(interestExact / annualPlanCostInr) : 0;

  return {
    dsoReductionDays: days,
    annualCreditSalesInr: Math.round(annualCreditSalesInr),
    workingCapitalReleasedInr: Math.round(releasedExact),
    interestSavedPerYearInr: Math.round(interestExact),
    annualPlanCostInr: Math.round(annualPlanCostInr),
    benefitToCostRatio: ratio,
  };
}

export function calculateRoiScenarios(
  assumptions: AssumptionsConfig,
  overrides?: Partial<Omit<RoiInputs, "dsoReductionDays">>,
): RoiResult[] {
  const revenueInr = overrides?.revenueInr ?? assumptions.roiDefaults.revenueInr;
  const b2bCreditShare = overrides?.b2bCreditShare ?? assumptions.roiDefaults.b2bCreditShare;
  const annualInterestRatePct = overrides?.annualInterestRatePct ?? assumptions.wcRateBankCcPct;
  const planPriceInrMonth = overrides?.planPriceInrMonth ?? assumptions.planPriceInrMonth;

  return assumptions.roiDsoScenariosDays.map((dsoReductionDays) =>
    calculateRoi({
      revenueInr,
      b2bCreditShare,
      dsoReductionDays,
      annualInterestRatePct,
      planPriceInrMonth,
    }),
  );
}