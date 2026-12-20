export interface RiskConfig {
  readonly provenance: "Design assumption";
  readonly weights: {
    readonly delay: number;
    readonly share: number;
    readonly size: number;
    readonly due: number;
  };
  readonly caps: {
    readonly delayMinDays: number;
    readonly delayMaxDays: number;
    readonly shareMin: number;
    readonly shareMax: number;
    readonly ratioMin: number;
    readonly ratioSpan: number;
    readonly duePreWindowDays: number;
    readonly duePreMaxPts: number;
    readonly overdueMaxDays: number;
    readonly overdueExtraMaxPts: number;
  };
  readonly priors: {
    readonly delayDays: number;
    readonly lateShare: number;
    readonly minClosedInvoices: number;
    readonly minBuyerAvgInr: number;
  };
  readonly thresholds: {
    readonly lowMaxExclusive: number;
    readonly mediumMaxExclusive: number;
  };
}

export const RISK_CONFIG: RiskConfig = {
  provenance: "Design assumption",
  weights: {
    delay: 35,
    share: 30,
    size: 15,
    due: 20,
  },
  caps: {
    delayMinDays: 0,
    delayMaxDays: 30,
    shareMin: 0,
    shareMax: 1,
    ratioMin: 1,
    ratioSpan: 1.5,
    duePreWindowDays: -7,
    duePreMaxPts: 8,
    overdueMaxDays: 30,
    overdueExtraMaxPts: 12,
  },
  priors: {
    delayDays: 8,
    lateShare: 0.35,
    minClosedInvoices: 3,
    minBuyerAvgInr: 1000,
  },
  thresholds: {
    lowMaxExclusive: 35,
    mediumMaxExclusive: 65,
  },
};