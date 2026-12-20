import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  TrendingDown,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "../context/AppContext";
import { formatDateDisplay } from "../lib/dates";
import { formatIndianScale, formatInr } from "../lib/format";
import { getOperationalHold } from "../lib/gates";

const AGEING_COLORS = ["#0ea5e9", "#f59e0b", "#f97316", "#e11d48"] as const;
const RISK_COLORS: Record<string, string> = {
  High: "#e11d48",
  Medium: "#d97706",
  Low: "#059669",
};

export const DashboardPage: React.FC = () => {
  const { state, portfolio, lastActionSummary } = useApp();

  const ageingData = useMemo(
    () => [
      {
        name: "Current",
        amount: portfolio.ageing.Current.amountInr,
        count: portfolio.ageing.Current.count,
      },
      {
        name: "1-15d",
        amount: portfolio.ageing["1-15"].amountInr,
        count: portfolio.ageing["1-15"].count,
      },
      {
        name: "16-30d",
        amount: portfolio.ageing["16-30"].amountInr,
        count: portfolio.ageing["16-30"].count,
      },
      {
        name: "30+d",
        amount: portfolio.ageing["30+"].amountInr,
        count: portfolio.ageing["30+"].count,
      },
    ],
    [portfolio.ageing],
  );

  const riskData = useMemo(
    () => [
      { name: "High", count: portfolio.riskMix.HIGH },
      { name: "Medium", count: portfolio.riskMix.MEDIUM },
      { name: "Low", count: portfolio.riskMix.LOW },
    ],
    [portfolio.riskMix],
  );

  const buyerData = useMemo(
    () =>
      portfolio.topBuyers.map((b) => ({
        name: b.buyer_name.length > 18 ? `${b.buyer_name.slice(0, 17)}…` : b.buyer_name,
        fullName: b.buyer_name,
        openAr: b.openArInr,
        count: b.invoiceCount,
      })),
    [portfolio.topBuyers],
  );

  const impactStats = useMemo(() => {
    let overdueCount = 0;
    let ptpActiveCount = 0;
    let disputeHoldCount = 0;

    for (const item of portfolio.scoredInvoices) {
      if (!item.isOpen) continue;
      if (item.daysFromDue > 0) overdueCount += 1;
      const { hold } = getOperationalHold(item.invoice, state.asOf);
      if (hold === "PTP_ACTIVE") ptpActiveCount += 1;
      if (hold === "DISPUTE_HOLD") disputeHoldCount += 1;
    }

    return {
      overdueCount,
      ptpActiveCount,
      disputeHoldCount,
      paidCount: portfolio.paidCount,
      messagesSent: state.messages.length,
    };
  }, [portfolio.scoredInvoices, portfolio.paidCount, state.asOf, state.messages.length]);

  const priorityQueue = useMemo(
    () =>
      portfolio.scoredInvoices
        .filter((s) => s.isOpen)
        .sort((a, b) => b.risk.score - a.risk.score)
        .slice(0, 5),
    [portfolio.scoredInvoices],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Collections Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            Portfolio snapshot as of <span className="font-semibold text-slate-800">{formatDateDisplay(state.asOf)}</span>{" "}
            ({portfolio.openCount} open, {portfolio.paidCount} paid
            {portfolio.notYetIssuedCount > 0
              ? `, ${portfolio.notYetIssuedCount} not yet issued`
              : ""}
            ).
          </p>
        </div>
        <Link
          to="/invoices"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <span>Open risk queue</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* KPI Cards */}
      <section aria-label="Key portfolio metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open AR (residual)</span>
            <IndianRupee className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{formatInr(portfolio.openArInr)}</div>
          <div className="mt-1 text-xs text-slate-600">
            {formatIndianScale(portfolio.openArInr)} across {portfolio.openCount} open invoices
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Overdue AR</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{formatInr(portfolio.overdueArInr)}</div>
          <div className="mt-1 text-xs text-slate-600">
            {formatIndianScale(portfolio.overdueArInr)} across {impactStats.overdueCount} overdue invoices
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open risk mix</span>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800">
              High: {portfolio.riskMix.HIGH}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800">
              Med: {portfolio.riskMix.MEDIUM}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
              Low: {portfolio.riskMix.LOW}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Rule-based score (Design assumption)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>DSO (demo portfolio, {portfolio.dsoWindowDays}-day window)</span>
            <TrendingDown className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{portfolio.dsoDays.toFixed(1)} days</div>
          <div className="mt-1 text-xs text-slate-600">
            {portfolio.dsoWindowDays}d credit sales: {formatInr(portfolio.creditSalesWindowInr)}
          </div>
        </div>
      </section>

      {/* Cash-cycle impact tile */}
      <section
        aria-label="Cash-cycle impact"
        className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
            <CheckCircle2 className="h-4 w-4 text-indigo-700" aria-hidden="true" />
            <span>Cash-cycle impact (live prototype state)</span>
          </div>
          <p className="text-xs text-indigo-900">
            {lastActionSummary ??
              "Test Pay, Promise-to-Pay, or Flag an issue on any Buyer page to see open AR, holds, and DSO update immediately."}
          </p>
          <p className="text-xs text-indigo-800">
            Note: Demo DSO ({portfolio.dsoDays.toFixed(1)} days) is higher than the 60-day baseline in the ROI calculator because the seed portfolio is intentionally overdue-heavy.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-medium">
          <span className="px-2.5 py-1 rounded bg-white border border-indigo-200 text-slate-800">
            Paid: {impactStats.paidCount}
          </span>
          <span className="px-2.5 py-1 rounded bg-white border border-indigo-200 text-slate-800">
            PTP holds: {impactStats.ptpActiveCount}
          </span>
          <span className="px-2.5 py-1 rounded bg-white border border-indigo-200 text-slate-800">
            Disputes: {impactStats.disputeHoldCount}
          </span>
          <span className="px-2.5 py-1 rounded bg-white border border-indigo-200 text-slate-800">
            Simulated sends: {impactStats.messagesSent}
          </span>
        </div>
      </section>

      {/* Charts Grid */}
      <section aria-label="Portfolio charts" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ageing Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900">Receivables ageing (by residual)</h2>
          <p className="text-xs text-slate-500 mt-0.5">Open invoices grouped by days from due date</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageingData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v: number | string) => formatIndianScale(Number(v))}
                  width={76}
                />
                <Tooltip
                  formatter={(value) => [formatInr(Number(value)), "Open AR"]}
                  labelFormatter={(label) => `Bucket: ${String(label)}`}
                />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                  {ageingData.map((entry, idx) => (
                    <Cell key={entry.name} fill={AGEING_COLORS[idx % AGEING_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Band Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900">Open invoices by risk band</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            High (&ge;65), Medium (35&ndash;64.9), Low (&lt;35) &middot; Design assumption
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} width={36} />
                <Tooltip formatter={(value) => [`${Number(value)} invoices`, "Count"]} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {riskData.map((entry) => (
                    <Cell key={entry.name} fill={RISK_COLORS[entry.name] ?? "#6366f1"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Open AR by Top 8 Buyers */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Open AR by buyer (top 8)</h2>
          <p className="text-xs text-slate-500 mt-0.5">Ranked by unpaid residual balance</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={buyerData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v: number | string) => formatIndianScale(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#334155" }}
                  width={136}
                />
                <Tooltip formatter={(value) => [formatInr(Number(value)), "Open AR"]} />
                <Bar dataKey="openAr" fill="#4f46e5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Top Priority Queue Preview */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Top 5 priority open invoices</h2>
            <p className="text-xs text-slate-500">Sorted by late-payment risk score</p>
          </div>
          <Link
            to="/invoices"
            className="text-xs font-medium text-indigo-700 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded px-1"
          >
            View all {portfolio.openCount} open invoices
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">Invoice</th>
                <th className="py-2 pr-3">Buyer</th>
                <th className="py-2 pr-3 text-right">Residual</th>
                <th className="py-2 pr-3">Due</th>
                <th className="py-2 pr-3">Score</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {priorityQueue.map((item) => {
                const inv = item.invoice;
                const bandClass =
                  item.risk.band === "HIGH"
                    ? "bg-rose-100 text-rose-800"
                    : item.risk.band === "MEDIUM"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800";
                return (
                  <tr key={inv.invoice_id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {inv.invoice_id}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">{inv.buyer_name}</td>
                    <td className="py-2.5 pr-3 text-right font-medium text-slate-900 whitespace-nowrap">
                      {formatInr(item.residualInr)}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateDisplay(inv.due_date)}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${bandClass}`}>
                        {item.risk.score.toFixed(1)} {item.risk.band}
                      </span>
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-3 text-xs font-medium">
                        <Link
                          to={`/invoices/${encodeURIComponent(inv.invoice_id)}`}
                          className="text-indigo-700 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded"
                        >
                          Inspect
                        </Link>
                        <Link
                          to={`/pay/${encodeURIComponent(inv.invoice_id)}`}
                          className="text-slate-700 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded"
                        >
                          Buyer page
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};