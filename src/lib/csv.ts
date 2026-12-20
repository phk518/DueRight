import Papa from "papaparse";
import type { BuyerEntityType, InvoiceRecord, InvoiceStatus } from "../types";
import { addDaysIso, isValidIsoDate } from "./dates";

export const REQUIRED_CSV_HEADERS = [
  "invoice_id",
  "buyer_id",
  "buyer_name",
  "buyer_entity_type",
  "invoice_date",
  "acceptance_date",
  "written_credit_days",
  "due_date",
  "invoice_amount_inr",
  "amount_paid_inr",
  "status",
  "past_invoice_count",
  "buyer_avg_past_delay_days",
  "buyer_late_invoice_share",
  "buyer_avg_invoice_inr",
  "written_objection_open",
  "ptp_date",
  "wa_opt_in",
  "wa_opted_out",
] as const;

export const MAX_CSV_BYTES = 1_048_576;
export const MAX_CSV_ROWS = 500;

const INVOICE_ID_RE = /^[A-Za-z0-9/-]{1,16}$/;
const ENTITY_TYPES: ReadonlySet<string> = new Set([
  "Company",
  "LLP",
  "Proprietorship",
  "Partnership",
  "Other",
]);
const STATUS_TYPES: ReadonlySet<string> = new Set(["OPEN", "PARTIAL", "PAID"]);

export interface CsvRowError {
  rowNumber: number;
  invoiceId: string;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export interface CsvParseResult {
  invoices: InvoiceRecord[];
  missingHeaders: string[];
  unknownHeaders: string[];
  errors: CsvRowError[];
  warnings: CsvRowError[];
  totalRowsRead: number;
}

function parseBool(raw: string): boolean | null {
  const v = raw.trim().toUpperCase();
  if (v === "TRUE") return true;
  if (v === "FALSE") return false;
  return null;
}

function stripTags(val: string): string {
  return val.replace(/<[^>]*>/g, "").trim();
}

export function parseInvoicesCsvText(csvText: string): CsvParseResult {
  const errors: CsvRowError[] = [];
  const warnings: CsvRowError[] = [];
  const invoices: InvoiceRecord[] = [];

  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h: string) => h.replace(/^\uFEFF/, "").trim(),
  });

  const fields = parsed.meta.fields ?? [];
  const fieldSet = new Set(fields);
  const missingHeaders = REQUIRED_CSV_HEADERS.filter((h) => !fieldSet.has(h));
  const unknownHeaders = fields.filter(
    (h) => !(REQUIRED_CSV_HEADERS as readonly string[]).includes(h),
  );

  if (missingHeaders.length > 0) {
    return {
      invoices: [],
      missingHeaders,
      unknownHeaders,
      errors: [
        {
          rowNumber: 1,
          invoiceId: "-",
          field: "header",
          message: `Missing required columns: ${missingHeaders.join(", ")}`,
          severity: "error",
        },
      ],
      warnings: [],
      totalRowsRead: parsed.data.length,
    };
  }

  const rowsToProcess = parsed.data.slice(0, MAX_CSV_ROWS);
  if (parsed.data.length > MAX_CSV_ROWS) {
    warnings.push({
      rowNumber: MAX_CSV_ROWS + 1,
      invoiceId: "-",
      field: "rows",
      message: `File has ${parsed.data.length} rows; capped at ${MAX_CSV_ROWS} rows.`,
      severity: "warning",
    });
  }

  const seenIds = new Set<string>();

  rowsToProcess.forEach((rawRow, idx) => {
    const rowNumber = idx + 2;
    const invoiceId = stripTags(String(rawRow.invoice_id ?? ""));
    const buyerId = stripTags(String(rawRow.buyer_id ?? ""));
    const buyerName = stripTags(String(rawRow.buyer_name ?? ""));
    const entityRaw = stripTags(String(rawRow.buyer_entity_type ?? ""));
    const invoiceDate = String(rawRow.invoice_date ?? "").trim();
    const acceptanceRaw = String(rawRow.acceptance_date ?? "").trim();
    const creditRaw = String(rawRow.written_credit_days ?? "").trim();
    const dueDate = String(rawRow.due_date ?? "").trim();
    const amountRaw = String(rawRow.invoice_amount_inr ?? "").trim();
    const paidRaw = String(rawRow.amount_paid_inr ?? "").trim();
    const statusRaw = String(rawRow.status ?? "").trim().toUpperCase();
    const pastCountRaw = String(rawRow.past_invoice_count ?? "").trim();
    const avgDelayRaw = String(rawRow.buyer_avg_past_delay_days ?? "").trim();
    const lateShareRaw = String(rawRow.buyer_late_invoice_share ?? "").trim();
    const avgInvRaw = String(rawRow.buyer_avg_invoice_inr ?? "").trim();
    const objectionRaw = String(rawRow.written_objection_open ?? "").trim();
    const ptpRaw = String(rawRow.ptp_date ?? "").trim();
    const waOptInRaw = String(rawRow.wa_opt_in ?? "").trim();
    const waOptedOutRaw = String(rawRow.wa_opted_out ?? "").trim();

    let rowHasError = false;

    if (!INVOICE_ID_RE.test(invoiceId)) {
      errors.push({
        rowNumber,
        invoiceId: invoiceId || "-",
        field: "invoice_id",
        message: "Must be 1-16 chars using only letters, digits, '-' and '/'.",
        severity: "error",
      });
      rowHasError = true;
    } else if (seenIds.has(invoiceId)) {
      errors.push({
        rowNumber,
        invoiceId,
        field: "invoice_id",
        message: `Duplicate invoice_id in CSV: ${invoiceId}.`,
        severity: "error",
      });
      rowHasError = true;
    }
    if (invoiceId) seenIds.add(invoiceId);

    if (!buyerId) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "buyer_id", message: "Required.", severity: "error" });
      rowHasError = true;
    }
    if (!buyerName) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "buyer_name", message: "Required.", severity: "error" });
      rowHasError = true;
    }

    const buyerEntityType: BuyerEntityType = ENTITY_TYPES.has(entityRaw)
      ? (entityRaw as BuyerEntityType)
      : "Other";

    if (!isValidIsoDate(invoiceDate)) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "invoice_date", message: "Invalid ISO date.", severity: "error" });
      rowHasError = true;
    }

    let acceptanceDate: string | null = null;
    if (acceptanceRaw !== "") {
      if (!isValidIsoDate(acceptanceRaw)) {
        errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "acceptance_date", message: "Invalid ISO date.", severity: "error" });
        rowHasError = true;
      } else {
        acceptanceDate = acceptanceRaw;
      }
    }

    if (!isValidIsoDate(dueDate)) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "due_date", message: "Invalid ISO date.", severity: "error" });
      rowHasError = true;
    }

    const writtenCreditDays = Number(creditRaw);
    if (creditRaw === "" || !Number.isFinite(writtenCreditDays)) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "written_credit_days", message: "Must be a number.", severity: "error" });
      rowHasError = true;
    }

    const invoiceAmountInr = Number(amountRaw);
    if (amountRaw === "" || !Number.isFinite(invoiceAmountInr) || invoiceAmountInr < 0) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "invoice_amount_inr", message: "Must be >= 0.", severity: "error" });
      rowHasError = true;
    }

    const amountPaidInr = Number(paidRaw);
    if (paidRaw === "" || !Number.isFinite(amountPaidInr) || amountPaidInr < 0) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "amount_paid_inr", message: "Must be >= 0.", severity: "error" });
      rowHasError = true;
    }

    if (!STATUS_TYPES.has(statusRaw)) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "status", message: "Must be OPEN, PARTIAL, or PAID.", severity: "error" });
      rowHasError = true;
    }

    const pastInvoiceCount = Number(pastCountRaw);
    if (pastCountRaw === "" || !Number.isFinite(pastInvoiceCount) || pastInvoiceCount < 0) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "past_invoice_count", message: "Must be >= 0.", severity: "error" });
      rowHasError = true;
    }

    const buyerAvgPastDelayDays = Number(avgDelayRaw);
    if (avgDelayRaw === "" || !Number.isFinite(buyerAvgPastDelayDays)) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "buyer_avg_past_delay_days", message: "Must be a number.", severity: "error" });
      rowHasError = true;
    }

    const buyerLateInvoiceShare = Number(lateShareRaw);
    if (lateShareRaw === "" || !Number.isFinite(buyerLateInvoiceShare) || buyerLateInvoiceShare < 0 || buyerLateInvoiceShare > 1) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "buyer_late_invoice_share", message: "Must be between 0 and 1.", severity: "error" });
      rowHasError = true;
    }

    const buyerAvgInvoiceInr = Number(avgInvRaw);
    if (avgInvRaw === "" || !Number.isFinite(buyerAvgInvoiceInr) || buyerAvgInvoiceInr < 0) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "buyer_avg_invoice_inr", message: "Must be >= 0.", severity: "error" });
      rowHasError = true;
    }

    const writtenObjectionOpen = parseBool(objectionRaw);
    if (writtenObjectionOpen === null) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "written_objection_open", message: "Must be TRUE or FALSE.", severity: "error" });
      rowHasError = true;
    }

    let ptpDate: string | null = null;
    if (ptpRaw !== "") {
      if (!isValidIsoDate(ptpRaw)) {
        errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "ptp_date", message: "Invalid ISO date.", severity: "error" });
        rowHasError = true;
      } else {
        ptpDate = ptpRaw;
      }
    }

    const waOptIn = parseBool(waOptInRaw);
    if (waOptIn === null) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "wa_opt_in", message: "Must be TRUE or FALSE.", severity: "error" });
      rowHasError = true;
    }

    const waOptedOut = parseBool(waOptedOutRaw);
    if (waOptedOut === null) {
      errors.push({ rowNumber, invoiceId: invoiceId || "-", field: "wa_opted_out", message: "Must be TRUE or FALSE.", severity: "error" });
      rowHasError = true;
    }

    if (rowHasError) return;

    const status = statusRaw as InvoiceStatus;
    const residual = Math.max(0, invoiceAmountInr - amountPaidInr);

    if (amountPaidInr > invoiceAmountInr) {
      warnings.push({
        rowNumber,
        invoiceId,
        field: "amount_paid_inr",
        message: "amount_paid_inr exceeds invoice_amount_inr.",
        severity: "warning",
      });
    }
    if (status === "PAID" && residual > 0) {
      warnings.push({
        rowNumber,
        invoiceId,
        field: "status",
        message: "status is PAID but residual balance is greater than 0.",
        severity: "warning",
      });
    }
    if (acceptanceDate && isValidIsoDate(dueDate)) {
      const effDays = writtenCreditDays <= 0 ? 15 : Math.min(writtenCreditDays, 45);
      const expectedDue = addDaysIso(acceptanceDate, effDays);
      if (expectedDue !== dueDate) {
        warnings.push({
          rowNumber,
          invoiceId,
          field: "due_date",
          message: `due_date (${dueDate}) differs from acceptance + effective credit days (${expectedDue}).`,
          severity: "warning",
        });
      }
    }

    invoices.push({
      invoice_id: invoiceId,
      buyer_id: buyerId,
      buyer_name: buyerName,
      buyer_entity_type: buyerEntityType,
      invoice_date: invoiceDate,
      acceptance_date: acceptanceDate,
      written_credit_days: writtenCreditDays,
      due_date: dueDate,
      invoice_amount_inr: invoiceAmountInr,
      amount_paid_inr: amountPaidInr,
      status,
      past_invoice_count: pastInvoiceCount,
      buyer_avg_past_delay_days: buyerAvgPastDelayDays,
      buyer_late_invoice_share: buyerLateInvoiceShare,
      buyer_avg_invoice_inr: buyerAvgInvoiceInr,
      written_objection_open: writtenObjectionOpen as boolean,
      ptp_date: ptpDate,
      wa_opt_in: waOptIn as boolean,
      wa_opted_out: waOptedOut as boolean,
    });
  });

  return {
    invoices,
    missingHeaders,
    unknownHeaders,
    errors,
    warnings,
    totalRowsRead: parsed.data.length,
  };
}

export function buildCsvTemplate(): string {
  return `${REQUIRED_CSV_HEADERS.join(",")}\n`;
}