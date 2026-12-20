import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpDown, ExternalLink, Search } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDateDisplay } from "../lib/dates";
import { formatInr } from "../lib/format";
import { getOperationalHold } from "../lib/gates";
import { resolvePaymentRail } from "../lib/rail";
import type { RiskBand } from "../lib/risk";
import { getRecommendedStage } from "../lib/stages";

type SortKey = "score" | "due_date" | "residual";

export const InvoicesPage: React.FC = () => {
  const { state, facts, portfolio } = useApp();

  const [query, setQuery] = useState("");
  const [bandFilter, setBandFilter] = useState<"ALL" | RiskBand>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "PARTIAL" | "PAID">("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDir(key === "due_date" ? "asc" : "desc");
    }
  };

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = portfolio.scoredInvoices.filter((item) => {
      const inv = item.invoice;
      if (bandFilter !== "ALL" && item.risk.band !== bandFilter) return false;
      if (statusFilter !== "ALL" && inv.status !== statusFilter) return false;
      if (q) {
        const hay = `${inv.invoice_id} ${inv.buyer_name} ${inv.buyer_id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "score") {
        cmp = a.risk.score - b.risk.score;
      } else if (sortBy === "residual") {
        cmp = a.residualInr - b.residualInr;
      } else {
        cmp = a.invoice.due_date.localeCompare(b.invoice.due_date);
      }
      return sortDir === "desc" ? -cmp : cmp;
    });
  }, [portfolio.scoredInvoices, query, bandFilter, statusFilter, sortBy, sortDir]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoices &amp; Risk Queue</h1>
          <p className="text-sm text-slate-600 mt-1">
            {filteredRows.length} of {portfolio.scoredInvoices.length} invoices shown as of{" "}
            <span className="font-semibold text-slate-800">{formatDateDisplay(state.asOf)}</span>.
          </p>
        </div>
        <Link
          to="/import"
          className="inline-flex items-center px-3.5 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          Import CSV
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search invoices by ID or buyer"
            placeholder="Search invoice ID or buyer name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="filter-band" className="text-xs font-medium text-slate-600">
            Risk band:
          </label>
          <select
            id="filter-band"
            value={bandFilter}
            onChange={(e) => setBandFilter(e.target.value as "ALL" | RiskBand)}
            className="text-sm border border-slate-300 rounded-md px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All bands</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
            <option value="PAID">Paid</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="filter-status" className="text-xs font-medium text-slate-600">
            Status:
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "OPEN" | "PARTIAL" | "PAID")
            }
            className="text-sm border border-slate-300 rounded-md px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="PARTIAL">PARTIAL</option>
            <option value="PAID">PAID</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">Invoice</th>
                <th className="py-3 px-3">Buyer</th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort("due_date")}
                    className="inline-flex items-center gap-1 font-semibold uppercase hover:text-slate-900 focus:outline-none"
                  >
                    Due date
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("residual")}
                    className="inline-flex items-center gap-1 font-semibold uppercase hover:text-slate-900 focus:outline-none"
                  >
                    Residual
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort("score")}
                    className="inline-flex items-center gap-1 font-semibold uppercase hover:text-slate-900 focus:outline-none"
                  >
                    Risk score
                    <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-3">Stage / Hold</th>
                <th className="py-3 px-3">Primary rail</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-sm text-slate-500">
                    No invoices match the current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((item) => {
                  const inv = item.invoice;
                  const hold = getOperationalHold(inv, state.asOf);
                  const stage =
                    item.isOpen && !hold.hold
                      ? getRecommendedStage(item.daysFromDue, item.risk.band, state.settings.stages)
                      : null;
                  const rail = resolvePaymentRail(item.residualInr, facts);

                  const bandClass =
                    item.risk.band === "HIGH"
                      ? "bg-rose-100 text-rose-800"
                      : item.risk.band === "MEDIUM"
                        ? "bg-amber-100 text-amber-800"
                        : item.risk.band === "LOW"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700";

                  return (
                    <tr
                      key={inv.invoice_id}
                      className={item.isIssued ? "hover:bg-slate-50" : "bg-slate-50/70 opacity-60"}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {inv.invoice_id}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.isIssued ? inv.status : "Not yet issued"}
                          {item.sec15Capped ? " · s.15 capped 45d" : ""}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-900">{inv.buyer_name}</div>
                        <div className="text-xs text-slate-500">
                          {inv.buyer_entity_type}
                          {inv.wa_opted_out ? " · WA opted out" : ""}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-slate-900">{formatDateDisplay(inv.due_date)}</div>
                        <div className="text-xs text-slate-500">
                          {item.daysFromDue > 0
                            ? `${item.daysFromDue}d overdue`
                            : item.daysFromDue === 0
                              ? "Due today"
                              : `In ${Math.abs(item.daysFromDue)}d`}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {formatInr(item.residualInr)}
                        </div>
                        {inv.amount_paid_inr > 0 && inv.status === "PARTIAL" && (
                          <div className="text-[11px] text-slate-500">
                            of {formatInr(inv.invoice_amount_inr)}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${bandClass}`}
                        >
                          {item.risk.score.toFixed(1)} {item.risk.band}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-xs">
                        {hold.hold === "PAID" ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            Paid
                          </span>
                        ) : hold.hold === "DISPUTE_HOLD" ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-medium">
                            Dispute hold
                          </span>
                        ) : hold.hold === "PTP_ACTIVE" ? (
                          <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-medium">
                            PTP until {formatDateDisplay(inv.ptp_date)}
                          </span>
                        ) : stage ? (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-medium">
                            {stage.id}
                          </span>
                        ) : (
                          <span className="text-slate-400">No stage due</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-700">
                        {rail.primaryLabel}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3 text-xs font-medium">
                          <Link
                            to={`/invoices/${encodeURIComponent(inv.invoice_id)}`}
                            className="text-indigo-700 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded"
                          >
                            Inspect
                          </Link>
                          <Link
                            to={`/pay/${encodeURIComponent(inv.invoice_id)}`}
                            className="inline-flex items-center gap-1 text-slate-700 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded"
                          >
                            <span>Buyer</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};