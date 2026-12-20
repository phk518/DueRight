import type {
  AssumptionsConfig,
  FactEntry,
  InvoiceRecord,
  MessageChannel,
  StageId,
  SupplierProfile,
} from "../types";
import { formatDateDisplay, diffDaysIso } from "./dates";
import { formatInr, formatInrExact } from "./format";
import { evaluateCompliance, type ComplianceEvaluation } from "./gates";
import { getResidual } from "./portfolio";

export interface MessagePreview {
  stage: StageId;
  channel: MessageChannel;
  subject: string | null;
  body: string;
  omittedNotes: string[];
  blockedByChannelRule: boolean;
  channelBlockReason: string | null;
  compliance: ComplianceEvaluation;
}

export interface BuildMessageOptions {
  earlyPayIncentiveEmail?: boolean;
  paymentLinkBase?: string;
}

function buildPaymentLink(invoiceId: string, base = "#/pay/"): string {
  return `${base}${encodeURIComponent(invoiceId)}`;
}

function renderWhatsAppBody(
  stage: StageId,
  invoice: InvoiceRecord,
  supplier: SupplierProfile,
  asOf: string,
  paymentLink: string,
): string {
  const residualText = formatInr(getResidual(invoice));
  const dueText = formatDateDisplay(invoice.due_date);
  const daysOverdue = Math.max(0, diffDaysIso(asOf, invoice.due_date));

  switch (stage) {
    case "T-3":
      return `Hi ${invoice.buyer_name} team, a quick note from ${supplier.name}. Invoice ${invoice.invoice_id} for ${residualText} is due on ${dueText}. You can view it, pay, or tell us about any correction here: ${paymentLink}. Reply STOP to opt out of invoice reminders.`;
    case "DUE":
      return `Hi ${invoice.buyer_name} team, Invoice ${invoice.invoice_id} for ${residualText} from ${supplier.name} is due today (${dueText}). Pay by UPI or bank transfer, confirm a payment date, or share your UTR if already paid: ${paymentLink}. Reply STOP to opt out of invoice reminders.`;
    case "PLUS_7":
      return `Hi ${invoice.buyer_name} team, our records show Invoice ${invoice.invoice_id} for ${residualText} was due on ${dueText} (${daysOverdue} days ago). If already paid, thank you; please share the UTR. Otherwise you can pay, commit a date, or report an issue here: ${paymentLink}. Reply STOP to opt out of invoice reminders.`;
    case "PLUS_15":
      return `Hi ${invoice.buyer_name} team, our records show Invoice ${invoice.invoice_id} for ${residualText} was due on ${dueText} (now ${daysOverdue} days overdue; please share a payment date or the UTR so we can update our records). You can pay, commit a date, or report an issue here: ${paymentLink}. Reply STOP to opt out of invoice reminders.`;
  }
}

export function buildMessagePreview(
  stage: StageId,
  channel: MessageChannel,
  invoice: InvoiceRecord,
  supplier: SupplierProfile,
  asOf: string,
  facts: Map<string, FactEntry>,
  assumptions: AssumptionsConfig,
  options: BuildMessageOptions = {},
): MessagePreview {
  const compliance = evaluateCompliance(invoice, supplier, asOf, facts, assumptions);
  const paymentLink = buildPaymentLink(invoice.invoice_id, options.paymentLinkBase);
  const residual = getResidual(invoice);
  const residualText = formatInr(residual);
  const dueText = formatDateDisplay(invoice.due_date);
  const acceptedText = formatDateDisplay(invoice.acceptance_date);
  const daysOverdue = Math.max(0, diffDaysIso(asOf, invoice.due_date));

  if (channel === "WhatsApp") {
    const optedOut = !invoice.wa_opt_in || invoice.wa_opted_out;
    return {
      stage,
      channel,
      subject: null,
      body: renderWhatsAppBody(stage, invoice, supplier, asOf, paymentLink),
      omittedNotes: [],
      blockedByChannelRule: optedOut,
      channelBlockReason: optedOut ? "Opted out of WhatsApp" : null,
      compliance,
    };
  }

  const omittedNotes: string[] = [];
  const paragraphs: string[] = [];
  let subject = `Payment reminder: Invoice ${invoice.invoice_id} (${residualText}, due ${dueText})`;

  if (stage === "T-3" || stage === "DUE") {
    paragraphs.push(`Dear ${invoice.buyer_name} Accounts Team,`);
    paragraphs.push(
      stage === "T-3"
        ? `This is a courtesy reminder from ${supplier.name} that Invoice ${invoice.invoice_id} for ${residualText} is due on ${dueText}.`
        : `Invoice ${invoice.invoice_id} for ${residualText} from ${supplier.name} is due today (${dueText}).`,
    );
    paragraphs.push(
      `You can view payment options, commit a payment date, or flag any correction here: ${paymentLink}`,
    );
    if (stage === "T-3" && options.earlyPayIncentiveEmail) {
      paragraphs.push(
        "Optional early-payment note: Please reach out to our accounts desk if you would like to settle ahead of due date. (Note: May count as promotional on WhatsApp; verify platform rules before using there.)",
      );
    }
    paragraphs.push(`Regards,\n${supplier.name}`);
  } else if (stage === "PLUS_7") {
    subject = `Payment follow-up: Invoice ${invoice.invoice_id} (${residualText}, due ${dueText})`;
    paragraphs.push(`Dear ${invoice.buyer_name} Accounts Team,`);
    paragraphs.push(
      `Our records show Invoice ${invoice.invoice_id} for ${residualText} (due ${dueText}, ${daysOverdue} days overdue) remains open. Please settle via the link below, share a confirmed payment date, or flag any invoice discrepancy: ${paymentLink}`,
    );

    if (compliance.tier1Allowed && compliance.statutoryRatePct !== null) {
      const interestText =
        compliance.accruedInterestInr !== null
          ? formatInrExact(compliance.accruedInterestInr)
          : "₹0.00";
      paragraphs.push(
        `For your records, ${supplier.name} is an Udyam-registered ${supplier.udyamTier} enterprise. Under Section 16 of the MSMED Act, 2006, payments after the Section 15 due date carry compound interest at three times the RBI Bank Rate (${compliance.statutoryRatePct}% p.a.; illustrative accrual to date: ${interestText}, pending CA confirmation of exact rests).`,
      );
    } else if (compliance.tier1BlockReason) {
      omittedNotes.push(`Statutory paragraph omitted: ${compliance.tier1BlockReason}`);
    }

    paragraphs.push(`Regards,\n${supplier.name}`);
  } else {
    subject = `Formal reminder: Invoice ${invoice.invoice_id} (${residualText}), ${daysOverdue} days overdue`;
    paragraphs.push(`Dear ${invoice.buyer_name} Accounts Team,`);
    paragraphs.push(
      `Invoice ${invoice.invoice_id} for ${residualText} (accepted on ${acceptedText}, due ${dueText}) is now ${daysOverdue} days overdue. Please use the payment instructions on your invoice page (${paymentLink}) and release payment or share a confirmed settlement date within 5 business days.`,
    );

    if (compliance.tier1Allowed && compliance.statutoryRatePct !== null) {
      const interestText =
        compliance.accruedInterestInr !== null
          ? formatInrExact(compliance.accruedInterestInr)
          : "₹0.00";
      paragraphs.push(
        `For your records, ${supplier.name} is an Udyam-registered ${supplier.udyamTier} enterprise. Under Section 16 of the MSMED Act, 2006, payments after the Section 15 due date carry compound interest at three times the RBI Bank Rate (${compliance.statutoryRatePct}% p.a.; illustrative accrual to date: ${interestText}, pending CA confirmation of exact rests).`,
      );
    } else if (compliance.tier1BlockReason) {
      omittedNotes.push(`Statutory paragraph omitted: ${compliance.tier1BlockReason}`);
    }

    if (compliance.tier2Allowed) {
      paragraphs.push(
        "Separately, under section 37(2)(g) of the Income-tax Act, 2025, amounts owed to micro and small enterprises beyond the Section 15 limit and unpaid at 31 March are disallowed for that tax year. We mention this only so your accounts team can plan the year-end.",
      );
    } else if (compliance.tier2BlockReason && compliance.tier1Allowed) {
      omittedNotes.push(`Statutory paragraph omitted: ${compliance.tier2BlockReason}`);
    }

    paragraphs.push(
      `We value the relationship and would like to close this smoothly.\n\nRegards,\n${supplier.name}`,
    );
  }

  return {
    stage,
    channel,
    subject,
    body: paragraphs.join("\n\n"),
    omittedNotes,
    blockedByChannelRule: false,
    channelBlockReason: null,
    compliance,
  };
}