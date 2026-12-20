import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Mail,
  MessageSquare,
  Send,
  ShieldAlert,
  Sliders,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDateDisplay } from "../lib/dates";
import { formatInr, formatInrExact } from "../lib/format";
import { evaluateCompliance } from "../lib/gates";
import { buildMessagePreview } from "../lib/messages";
import { resolvePaymentRail } from "../lib/rail";
import { scoreFromInputs } from "../lib/risk";
import { getRecommendedStage } from "../lib/stages";
import type { MessageChannel, StageId } from "../types";

const STAGE_IDS: StageId[] = ["T-3", "DUE", "PLUS_7", "PLUS_15"];

export const InvoiceDetailPage: React.FC = () => {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const decodedId = invoiceId ? decodeURIComponent(invoiceId) : "";

  const {
    state,
    facts,
    assumptions,
    portfolio,
    logSimulatedMessage,
    toggleWaOptOut,
  } = useApp();

  const scored = useMemo(
    () => portfolio.scoredInvoices.find((s) => s.invoice.invoice_id === decodedId),
    [portfolio.scoredInvoices, decodedId],
  );

  const recommendedStage = useMemo(() => {
    if (!scored) return "DUE" as StageId;
    const rec = getRecommendedStage(
      scored.daysFromDue,
      scored.risk.band,
      state.settings.stages,
    );
    return rec?.id ?? "DUE";
  }, [scored, state.settings.stages]);

  const [selectedStage, setSelectedStage] = useState<StageId>(recommendedStage);
  const [selectedChannel, setSelectedChannel] = useState<MessageChannel>("Email");
  const [earlyPayEmail, setEarlyPayEmail] = useState(false);
  const [sentFlash, setSentFlash] = useState<string | null>(null);

  // What-if slider state (initialized from current invoice)
  const [whatIfDelay, setWhatIfDelay] = useState<number>(
    scored?.invoice.buyer_avg_past_delay_days ?? 0,
  );
  const [whatIfLateSharePct, setWhatIfLateSharePct] = useState<number>(
    Math.round((scored?.invoice.buyer_late_invoice_share ?? 0) * 100),
  );
  const [whatIfDaysFromDue, setWhatIfDaysFromDue] = useState<number>(
    scored?.daysFromDue ?? 0,
  );

  if (!scored) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <h1 className="text-lg font-semibold text-slate-900">Invoice not found</h1>
        <p className="text-sm text-slate-600">
          No invoice matched ID <span className="font-mono">{decodedId || "(empty)"}</span>.
        </p>
        <Link
          to="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to invoices
        </Link>
      </div>
    );
  }

  const inv = scored.invoice;
  const compliance = evaluateCompliance(inv, state.supplier, state.asOf, facts, assumptions);
  const rail = resolvePaymentRail(scored.residualInr, facts);

  const whatIfRisk = scoreFromInputs(
    {
      status: inv.status,
      pastInvoiceCount: inv.past_invoice_count,
      avgPastDelayDays: whatIfDelay,
      lateInvoiceShare: whatIfLateSharePct / 100,
      invoiceAmountInr: inv.invoice_amount_inr,
      buyerAvgInvoiceInr: inv.buyer_avg_invoice_inr,
      daysFromDue: whatIfDaysFromDue,
    },
    portfolio.portfolioMedianInr,
  );

  const preview = buildMessagePreview(
    selectedStage,
    selectedChannel,
    inv,
    state.supplier,
    state.asOf,
    facts,
    assumptions,
    { earlyPayIncentiveEmail: earlyPayEmail },
  );

  const invoiceMessages = state.messages.filter((m) => m.invoice_id === inv.invoice_id);

  const canSimulateSend =
    !preview.blockedByChannelRule &&
    compliance.operationalHold === null;

  const handleSimulateSend = () => {
    if (!canSimulateSend) return;
    logSimulatedMessage({
      invoice_id: inv.invoice_id,
      stage: selectedStage,
      channel: selectedChannel,
      sentOn: state.asOf,
      body: preview.body,
    });
    setSentFlash(`Simulated ${selectedChannel} (${selectedStage}) logged for ${inv.invoice_id}.`);
    setTimeout(() => setSentFlash(null), 3000);
  };

  const resetWhatIf = () => {
    setWhatIfDelay(inv.buyer_avg_past_delay_days);
    setWhatIfLateSharePct(Math.round(inv.buyer_late_invoice_share * 100));
    setWhatIfDaysFromDue(scored.daysFromDue);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/invoices"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to invoices
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 font-mono">{inv.invoice_id}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {inv.buyer_name} ({inv.buyer_entity_type}) &middot; Residual:{" "}
            <span className="font-semibold text-slate-900">{formatInr(scored.residualInr)}</span>{" "}
            &middot; Due: {formatDateDisplay(inv.due_date)}
            {scored.sec15Capped && (
              <span className="ml-2 inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-medium">
                Written {inv.written_credit_days}d capped at 45d (MSMED s.15)
              </span>
            )}
          </p>
        </div>

        <Link
          to={`/pay/${encodeURIComponent(inv.invoice_id)}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <span>Open buyer payment page</span>
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Hold Banner */}
      {compliance.operationalHold && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-300 text-amber-950 rounded-lg px-4 py-3 text-sm flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Hold active ({compliance.operationalHold}):</strong> {compliance.holdReason}
          </span>
        </div>
      )}

      {/* Top Row: Risk Breakdown + What-if Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Risk Score Breakdown */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Late-payment risk score</h2>
              <p className="text-xs text-slate-500">Rule-based score (Design assumption)</p>
            </div>
            <span
              className={`px-3 py-1 rounded-md text-sm font-bold ${
                scored.risk.band === "HIGH"
                  ? "bg-rose-100 text-rose-800"
                  : scored.risk.band === "MEDIUM"
                    ? "bg-amber-100 text-amber-800"
                    : scored.risk.band === "LOW"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
              }`}
            >
              {scored.risk.score.toFixed(1)} / 100 ({scored.risk.band})
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="bg-slate-50 rounded p-2.5 border border-slate-100">
              <div className="text-[11px] text-slate-500">Delay (max 35)</div>
              <div className="text-sm font-bold text-slate-900">{scored.risk.delayPts.toFixed(1)}</div>
            </div>
            <div className="bg-slate-50 rounded p-2.5 border border-slate-100">
              <div className="text-[11px] text-slate-500">Late share (30)</div>
              <div className="text-sm font-bold text-slate-900">{scored.risk.sharePts.toFixed(1)}</div>
            </div>
            <div className="bg-slate-50 rounded p-2.5 border border-slate-100">
              <div className="text-[11px] text-slate-500">Size (max 15)</div>
              <div className="text-sm font-bold text-slate-900">{scored.risk.sizePts.toFixed(1)}</div>
            </div>
            <div className="bg-slate-50 rounded p-2.5 border border-slate-100">
              <div className="text-[11px] text-slate-500">Due/Overdue (20)</div>
              <div className="text-sm font-bold text-slate-900">{scored.risk.duePts.toFixed(1)}</div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase text-slate-500">Top reasons</h3>
            {scored.risk.topReasons.length === 0 ? (
              <p className="text-xs text-slate-500 mt-1">Invoice is paid; no active risk factors.</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-sm text-slate-800 list-disc list-inside">
                {scored.risk.topReasons.map((r) => (
                  <li key={r.code}>{r.text}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 text-xs text-slate-700 space-y-1">
            <div>
              <strong>Recommended action:</strong> {scored.risk.recommendedAction}
            </div>
            <div>
              <strong>Primary payment rail:</strong> {rail.primaryLabel}
            </div>
          </div>
        </section>

        {/* What-if Simulator */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">What-if score simulator</h2>
            </div>
            <button
              type="button"
              onClick={resetWhatIf}
              className="text-xs font-medium text-indigo-700 hover:underline focus:outline-none"
            >
              Reset sliders
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Adjust inputs below to see how the deterministic score responds (does not mutate saved data).
          </p>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <label htmlFor="wi-delay">Buyer avg past delay (days)</label>
                <span>{whatIfDelay}d</span>
              </div>
              <input
                id="wi-delay"
                type="range"
                min={-5}
                max={45}
                value={whatIfDelay}
                onChange={(e) => setWhatIfDelay(Number(e.target.value))}
                className="w-full accent-indigo-600 mt-1"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <label htmlFor="wi-share">Buyer late invoice share</label>
                <span>{whatIfLateSharePct}%</span>
              </div>
              <input
                id="wi-share"
                type="range"
                min={0}
                max={100}
                value={whatIfLateSharePct}
                onChange={(e) => setWhatIfLateSharePct(Number(e.target.value))}
                className="w-full accent-indigo-600 mt-1"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <label htmlFor="wi-dd">Days from due date</label>
                <span>{whatIfDaysFromDue}d</span>
              </div>
              <input
                id="wi-dd"
                type="range"
                min={-15}
                max={45}
                value={whatIfDaysFromDue}
                onChange={(e) => setWhatIfDaysFromDue(Number(e.target.value))}
                className="w-full accent-indigo-600 mt-1"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-3 flex items-center justify-between">
            <div className="text-xs text-slate-600">Simulated score</div>
            <div className="text-base font-bold text-indigo-700">
              {whatIfRisk.score.toFixed(1)} ({whatIfRisk.band})
            </div>
          </div>
        </section>
      </div>

      {/* Statutory Compliance Gates */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Statutory compliance gates (MSMED Act &amp; Income-tax Act 2025)
            </h2>
            <p className="text-xs text-slate-500">
              All 5 gates must pass with verified facts before statutory paragraphs appear in emails.
            </p>
          </div>
          {compliance.accruedInterestInr !== null && compliance.statutoryRatePct !== null && (
            <div className="text-xs bg-indigo-50 border border-indigo-200 text-indigo-900 px-3 py-1.5 rounded-md">
              Illustrative s.16 interest ({compliance.statutoryRatePct}% p.a.):{" "}
              <strong>{formatInrExact(compliance.accruedInterestInr)}</strong>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {compliance.gates.map((gate) => (
            <div
              key={gate.id}
              className={`rounded-md border p-3 text-xs space-y-1 ${
                gate.passed
                  ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                  : gate.pendingVerification
                    ? "bg-slate-100 border-slate-300 text-slate-800"
                    : "bg-rose-50 border-rose-200 text-rose-950"
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>{gate.id}</span>
                {gate.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-slate-600" aria-hidden="true" />
                )}
              </div>
              <p className="leading-snug">{gate.reason}</p>
            </div>
          ))}
        </div>

        {compliance.amendmentNote && (
          <p className="text-xs text-slate-500">{compliance.amendmentNote}</p>
        )}
      </section>

      {/* Message Preview & Simulated Send */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Message preview &amp; simulated send</h2>
            <p className="text-xs text-slate-500">
              WhatsApp stays factual (Utility-safe) with mandatory STOP footer. Statutory notes appear on Email only when all gates pass.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={inv.wa_opted_out}
              onChange={(e) => toggleWaOptOut(inv.invoice_id, e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Buyer opted out of WhatsApp
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
            {STAGE_IDS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStage(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded ${
                  selectedStage === st
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
            <button
              type="button"
              onClick={() => setSelectedChannel("Email")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded ${
                selectedChannel === "Email"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Email
            </button>
            <button
              type="button"
              onClick={() => setSelectedChannel("WhatsApp")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded ${
                selectedChannel === "WhatsApp"
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              WhatsApp
            </button>
          </div>

          {selectedChannel === "Email" && selectedStage === "T-3" && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={earlyPayEmail}
                onChange={(e) => setEarlyPayEmail(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Include optional early-pay note (email only)
            </label>
          )}
        </div>

        {preview.blockedByChannelRule && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-md px-3 py-2 text-xs font-medium">
            Channel blocked: {preview.channelBlockReason}
          </div>
        )}

        {preview.omittedNotes.length > 0 && (
          <div className="bg-slate-100 border border-slate-200 text-slate-700 rounded-md px-3 py-2 text-xs space-y-1">
            {preview.omittedNotes.map((note, idx) => (
              <div key={idx}>{note}</div>
            ))}
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2">
          {preview.subject && (
            <div className="text-xs font-semibold text-slate-900 border-b border-slate-200 pb-2">
              Subject: {preview.subject}
            </div>
          )}
          <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed">
            {preview.body}
          </pre>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canSimulateSend}
            onClick={handleSimulateSend}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Log simulated send
          </button>
          {sentFlash && <span className="text-xs font-medium text-emerald-700">{sentFlash}</span>}
        </div>

        {/* Message Log */}
        {invoiceMessages.length > 0 && (
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <h3 className="text-xs font-semibold uppercase text-slate-500">
              Simulated message log ({invoiceMessages.length})
            </h3>
            <ul className="space-y-2">
              {invoiceMessages.map((m) => (
                <li
                  key={m.id}
                  className="text-xs bg-slate-50 border border-slate-200 rounded p-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    <strong>{m.channel}</strong> &middot; {m.stage} &middot; {formatDateDisplay(m.sentOn)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">
                    {m.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};