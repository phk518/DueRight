import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Copy,
  CreditCard,
  Flag,
  Landmark,
  ShieldCheck,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { PROTOTYPE_DISCLAIMER } from "../components/Layout";
import { useApp } from "../context/AppContext";
import { addDaysIso, formatDateDisplay, isValidIsoDate } from "../lib/dates";
import { formatInr } from "../lib/format";
import { getOperationalHold } from "../lib/gates";
import { getResidual } from "../lib/portfolio";
import { buildBankTransferDetails, resolvePaymentRail } from "../lib/rail";
import { buildUpiPayUri } from "../lib/upi";

const DISPUTE_REASONS = [
  "Quantity / weight discrepancy",
  "Quality / garment defect",
  "Rate or GST mismatch",
  "Already paid (UTR to be reconciled)",
  "Other",
] as const;

export const BuyerPayPage: React.FC = () => {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const decodedId = invoiceId ? decodeURIComponent(invoiceId) : "";

  const {
    state,
    facts,
    markInvoicePaid,
    setInvoicePtp,
    flagInvoiceDispute,
  } = useApp();

  const invoice = useMemo(
    () => state.invoices.find((inv) => inv.invoice_id === decodedId),
    [state.invoices, decodedId],
  );

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [demoUtr, setDemoUtr] = useState("DEMO-UTR-20261230");
  const [ptpDate, setPtpDate] = useState(() => addDaysIso(state.asOf, 5));
  const [disputeReason, setDisputeReason] = useState<string>(DISPUTE_REASONS[0]);
  const [disputeNote, setDisputeNote] = useState("");
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const handleCopy = (label: string, value: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => undefined);
    }
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (!invoice) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <div className="bg-amber-100 border-b border-amber-300 text-amber-950 text-xs font-medium px-4 py-1.5 text-center">
          {PROTOTYPE_DISCLAIMER}
        </div>
        <main className="flex-1 max-w-md w-full mx-auto px-4 py-10">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-center">
            <h1 className="text-lg font-bold text-slate-900">Invoice link not found</h1>
            <p className="text-sm text-slate-600">
              No demo invoice matched <span className="font-mono">{decodedId || "(empty)"}</span>.
            </p>
            <Link
              to="/"
              className="inline-block text-sm font-medium text-indigo-700 hover:underline"
            >
              Return to seller dashboard
            </Link>
          </div>
        </main>
        <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-600">
          {PROTOTYPE_DISCLAIMER}
        </footer>
      </div>
    );
  }

  const residual = getResidual(invoice);
  const rail = resolvePaymentRail(residual, facts);
  const bankDetails = buildBankTransferDetails(state.supplier, invoice.invoice_id, residual);
  const hold = getOperationalHold(invoice, state.asOf);
  const upiUri = buildUpiPayUri({
    vpa: state.supplier.demoVpa,
    payeeName: state.supplier.name,
    invoiceId: invoice.invoice_id,
    residualInr: residual,
  });

  const handleSimulatePay = (e: React.FormEvent) => {
    e.preventDefault();
    const utr = demoUtr.trim() || `DEMO-${Date.now()}`;
    markInvoicePaid(invoice.invoice_id, utr);
    setActionFeedback(`Payment recorded (simulated UTR: ${utr}). Thank you!`);
  };

  const handleSubmitPtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIsoDate(ptpDate)) return;
    setInvoicePtp(invoice.invoice_id, ptpDate);
    setActionFeedback(`Promise-to-Pay confirmed for ${formatDateDisplay(ptpDate)}. Reminders paused.`);
  };

  const handleSubmitDispute = (e: React.FormEvent) => {
    e.preventDefault();
    flagInvoiceDispute(invoice.invoice_id, disputeReason, disputeNote);
    setActionFeedback("Issue reported. Automated reminders are now paused while we review.");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <div className="bg-amber-100 border-b border-amber-300 text-amber-950 text-xs font-medium px-4 py-1.5 text-center">
        {PROTOTYPE_DISCLAIMER}
      </div>

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6 space-y-5">
        {/* Top brand bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{state.supplier.name}</div>
              <div className="text-[11px] text-slate-500">
                GSTIN: {state.supplier.gstin} &middot; {state.supplier.city}
              </div>
            </div>
          </div>
          <Link
            to={`/invoices/${encodeURIComponent(invoice.invoice_id)}`}
            className="text-xs font-medium text-indigo-700 hover:underline"
          >
            Seller view
          </Link>
        </div>

        {/* Invoice Summary Card */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs uppercase font-semibold text-slate-500">Invoice</div>
              <div className="text-lg font-bold font-mono text-slate-900">{invoice.invoice_id}</div>
              <div className="text-xs text-slate-600 mt-0.5">Billed to {invoice.buyer_name}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Balance due</div>
              <div className="text-2xl font-bold text-slate-900">{formatInr(residual)}</div>
              <div className="text-xs text-slate-500">Due {formatDateDisplay(invoice.due_date)}</div>
            </div>
          </div>

          {hold.hold && (
            <div
              role="status"
              className={`rounded-md px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                hold.hold === "PAID"
                  ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                  : "bg-sky-50 border border-sky-200 text-sky-900"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{hold.reason}</span>
            </div>
          )}

          {actionFeedback && (
            <div
              role="status"
              className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md px-3 py-2 text-xs font-medium"
            >
              {actionFeedback}
            </div>
          )}
        </section>

        {/* Payment Options (only if not PAID) */}
        {residual > 0 && (
          <>
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  1. Pay now ({rail.primaryLabel})
                </h2>
              </div>

              {rail.upiEnabled ? (
                <div className="space-y-3">
                  <div className="flex flex-col items-center bg-slate-50 border border-slate-200 rounded-lg p-4">
                    <QRCodeSVG value={upiUri} size={168} includeMargin />
                    <p className="text-xs text-slate-600 mt-2 text-center">
                      Scan live with any UPI app to pay <strong>{formatInr(residual)}</strong>
                    </p>
                    {rail.qrShareCapInr !== null && residual > rail.qrShareCapInr && (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1 mt-2 text-center">
                        Scan directly on screen. Gallery QR-share is capped at {formatInr(rail.qrShareCapInr)}.
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 mt-1.5 text-center">
                      {rail.dailyLimitNote}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                    <span className="font-mono text-slate-800 truncate">{state.supplier.demoVpa}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy("vpa", state.supplier.demoVpa)}
                      className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {copiedField === "vpa" ? "Copied" : "Copy VPA"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-xs text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">UPI disabled for this amount</div>
                    <p className="mt-0.5">{rail.upiDisabledTooltip}</p>
                    {rail.showStagedPlanHint && (
                      <p className="mt-1 text-amber-900">
                        Prefer smaller instalments? Contact accounts to arrange a staged payment across separate days.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Bank Transfer Details */}
              {rail.showBankTransfer && (
                <div className="border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Landmark className="h-4 w-4 text-slate-600" aria-hidden="true" />
                    {rail.bankTransferLabel}
                  </div>
                  <dl className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-slate-700">
                    <dt className="text-slate-500">Beneficiary</dt>
                    <dd className="font-medium text-slate-900">{bankDetails.beneficiaryName}</dd>
                    <dt className="text-slate-500">Virtual A/C</dt>
                    <dd className="font-mono font-medium text-slate-900 flex items-center gap-2">
                      <span>{bankDetails.virtualAccountNumber}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy("va", bankDetails.virtualAccountNumber)}
                        className="text-indigo-700 hover:underline font-sans"
                      >
                        {copiedField === "va" ? "Copied" : "Copy"}
                      </button>
                    </dd>
                    <dt className="text-slate-500">IFSC</dt>
                    <dd className="font-mono font-medium text-slate-900">{bankDetails.ifsc}</dd>
                    <dt className="text-slate-500">Reference</dt>
                    <dd className="font-mono font-medium text-slate-900">{bankDetails.reference}</dd>
                  </dl>
                </div>
              )}

              {/* Simulate Payment */}
              <form onSubmit={handleSimulatePay} className="pt-2 border-t border-slate-100 space-y-2">
                <label htmlFor="demo-utr" className="block text-xs font-medium text-slate-700">
                  Simulate payment (demo UTR / reference)
                </label>
                <div className="flex gap-2">
                  <input
                    id="demo-utr"
                    type="text"
                    value={demoUtr}
                    onChange={(e) => setDemoUtr(e.target.value)}
                    className="flex-1 border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-md bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    Mark Paid (Demo)
                  </button>
                </div>
              </form>
            </section>

            {/* 2. Promise to Pay */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-sky-600" aria-hidden="true" />
                2. Confirm a payment date (Promise-to-Pay)
              </h2>
              <p className="text-xs text-slate-600">
                Need a few days? Commit a settlement date to pause automated reminders until then.
              </p>
              <form onSubmit={handleSubmitPtp} className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Promise to pay date"
                  value={ptpDate}
                  min={state.asOf}
                  onChange={(e) => setPtpDate(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-md bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  Confirm date
                </button>
              </form>
            </section>

            {/* 3. Flag an Issue */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Flag className="h-4 w-4 text-rose-600" aria-hidden="true" />
                3. Flag an invoice issue
              </h2>
              <p className="text-xs text-slate-600">
                Reporting a discrepancy immediately pauses reminders and statutory escalation until resolved.
              </p>
              <form onSubmit={handleSubmitDispute} className="space-y-3">
                <div>
                  <label htmlFor="dispute-reason" className="block text-xs font-medium text-slate-700">
                    Reason
                  </label>
                  <select
                    id="dispute-reason"
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {DISPUTE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dispute-note" className="block text-xs font-medium text-slate-700">
                    Optional note
                  </label>
                  <textarea
                    id="dispute-note"
                    rows={2}
                    value={disputeNote}
                    onChange={(e) => setDisputeNote(e.target.value)}
                    placeholder="Add PO / debit note reference..."
                    className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-md bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  Submit issue &amp; pause reminders
                </button>
              </form>
            </section>
          </>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-600">
        {PROTOTYPE_DISCLAIMER}
      </footer>
    </div>
  );
};