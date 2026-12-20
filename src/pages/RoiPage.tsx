import React, { useMemo, useState } from "react";
import { Calculator, IndianRupee, RotateCcw } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatIndianScale, formatInr } from "../lib/format";
import { calculateRoiScenarios } from "../lib/roi";

export const RoiPage: React.FC = () => {
  const { assumptions, portfolio } = useApp();

  const [revenueCr, setRevenueCr] = useState<number>(
    assumptions.roiDefaults.revenueInr / 10_000_000,
  );
  const [b2bSharePct, setB2bSharePct] = useState<number>(
    Math.round(assumptions.roiDefaults.b2bCreditShare * 100),
  );
  const [ratePct, setRatePct] = useState<number>(assumptions.wcRateBankCcPct);
  const [planPriceInr, setPlanPriceInr] = useState<number>(assumptions.planPriceInrMonth);

  const revenueInr = Math.max(0, revenueCr) * 10_000_000;

  const scenarios = useMemo(
    () =>
      calculateRoiScenarios(assumptions, {
        revenueInr,
        b2bCreditShare: Math.min(100, Math.max(0, b2bSharePct)) / 100,
        annualInterestRatePct: Math.max(0, ratePct),
        planPriceInrMonth: Math.max(0, planPriceInr),
      }),
    [assumptions, revenueInr, b2bSharePct, ratePct, planPriceInr],
  );

  const annualCreditSalesInr = scenarios[0]?.annualCreditSalesInr ?? 0;
  const annualPlanCostInr = scenarios[0]?.annualPlanCostInr ?? 0;

  const handleReset = () => {
    setRevenueCr(assumptions.roiDefaults.revenueInr / 10_000_000);
    setB2bSharePct(Math.round(assumptions.roiDefaults.b2bCreditShare * 100));
    setRatePct(assumptions.wcRateBankCcPct);
    setPlanPriceInr(assumptions.planPriceInrMonth);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Working-Capital ROI Calculator</h1>
          <p className="text-sm text-slate-600 mt-1">
            Illustrative cash-cycle savings from reducing Days Sales Outstanding (DSO). All defaults are design assumptions.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset defaults
        </button>
      </div>

      {/* Inputs */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Business &amp; financing inputs</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="roi-rev" className="block text-xs font-medium text-slate-700">
              Annual revenue (₹ Crore)
            </label>
            <input
              id="roi-rev"
              type="number"
              min={0.5}
              max={500}
              step={0.5}
              value={revenueCr}
              onChange={(e) => setRevenueCr(Number(e.target.value))}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-[11px] text-slate-500 mt-1">{formatInr(revenueInr)}</div>
          </div>

          <div>
            <label htmlFor="roi-share" className="block text-xs font-medium text-slate-700">
              B2B credit sales share (%)
            </label>
            <input
              id="roi-share"
              type="number"
              min={0}
              max={100}
              step={5}
              value={b2bSharePct}
              onChange={(e) => setB2bSharePct(Number(e.target.value))}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-[11px] text-slate-500 mt-1">
              Credit sales: {formatIndianScale(annualCreditSalesInr)}/yr
            </div>
          </div>

          <div>
            <label htmlFor="roi-rate" className="block text-xs font-medium text-slate-700">
              Working-capital cost (% p.a.)
            </label>
            <input
              id="roi-rate"
              type="number"
              min={1}
              max={36}
              step={0.5}
              value={ratePct}
              onChange={(e) => setRatePct(Number(e.target.value))}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="mt-1.5 flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setRatePct(assumptions.wcRateBankCcPct)}
                className="text-indigo-700 hover:underline font-medium"
              >
                Bank CC ({assumptions.wcRateBankCcPct}%)
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setRatePct(assumptions.wcRateBlendedPct)}
                className="text-indigo-700 hover:underline font-medium"
              >
                Blended ({assumptions.wcRateBlendedPct}%)
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="roi-plan" className="block text-xs font-medium text-slate-700">
              DueRight plan (₹ / month)
            </label>
            <input
              id="roi-plan"
              type="number"
              min={0}
              step={100}
              value={planPriceInr}
              onChange={(e) => setPlanPriceInr(Number(e.target.value))}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-[11px] text-slate-500 mt-1">
              Annual cost: {formatInr(annualPlanCostInr)}
            </div>
          </div>
        </div>
      </section>

      {/* Scenario Cards */}
      <section aria-label="DSO reduction scenarios" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {scenarios.map((sc) => (
          <div
            key={sc.dsoReductionDays}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded">
                -{sc.dsoReductionDays} days DSO
              </span>
              <span className="text-xs font-semibold text-emerald-700">
                {sc.benefitToCostRatio.toFixed(1)}x ROI
              </span>
            </div>

            <div>
              <div className="text-xs text-slate-500">Working capital released</div>
              <div className="text-2xl font-bold text-slate-900 mt-0.5">
                {formatInr(sc.workingCapitalReleasedInr)}
              </div>
              <div className="text-xs text-slate-500">
                {formatIndianScale(sc.workingCapitalReleasedInr)}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1">
                <IndianRupee className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Annual interest saved
              </span>
              <span className="font-bold text-emerald-700">
                {formatInr(sc.interestSavedPerYearInr)}/yr
              </span>
            </div>
          </div>
        ))}
      </section>

      {/* Comparison Table & Methodology Note */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Scenario breakdown</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">DSO reduction</th>
                <th className="py-2 pr-4 text-right">WC released</th>
                <th className="py-2 pr-4 text-right">Interest saved / yr</th>
                <th className="py-2 pr-4 text-right">Plan cost / yr</th>
                <th className="py-2 text-right">Benefit / Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scenarios.map((sc) => (
                <tr key={sc.dsoReductionDays}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {sc.dsoReductionDays} days
                  </td>
                  <td className="py-2.5 pr-4 text-right text-slate-800">
                    {formatInr(sc.workingCapitalReleasedInr)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-semibold text-emerald-700">
                    {formatInr(sc.interestSavedPerYearInr)}
                  </td>
                  <td className="py-2.5 pr-4 text-right text-slate-600">
                    {formatInr(sc.annualPlanCostInr)}
                  </td>
                  <td className="py-2.5 text-right font-bold text-indigo-700">
                    {sc.benefitToCostRatio.toFixed(1)}x
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Formula: <code className="bg-slate-100 px-1 rounded">WC Released = (Annual Credit Sales / 365) × DSO Reduction Days</code>;{" "}
          <code className="bg-slate-100 px-1 rounded">Interest Saved = WC Released × Cost of Capital</code>. Note: The current demo portfolio shows a{" "}
          <strong>{portfolio.dsoDays.toFixed(1)}-day</strong> DSO (90-day window) because the 20 seed invoices are intentionally overdue-heavy, whereas the ROI baseline assumes a typical {assumptions.roiDefaults.baselineDsoDays}-day MSME cycle.
        </p>
      </section>
    </div>
  );
};