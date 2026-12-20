import type { FactEntry, SupplierProfile } from "../types";
import { getFact, isUsable } from "../data/facts";
import { formatInr } from "./format";

export type PrimaryRail = "PAID" | "UPI" | "NEFT" | "RTGS" | "NEFT_OR_RTGS";

export interface BankTransferDetails {
  beneficiaryName: string;
  virtualAccountNumber: string;
  ifsc: string;
  amountInr: number;
  reference: string;
}

export interface RailDecision {
  primary: PrimaryRail;
  primaryLabel: string;
  upiEnabled: boolean;
  upiDisabledTooltip: string | null;
  showBankTransfer: boolean;
  bankTransferLabel: string;
  showStagedPlanHint: boolean;
  dailyLimitNote: string;
  qrShareCapInr: number | null;
  upiPerTxnCapInr: number;
  rtgsMinInr: number | null;
  rtgsMinVerified: boolean;
}

export function buildVirtualAccountNumber(
  prefix: string,
  invoiceId: string,
): string {
  const digits = invoiceId.replace(/[^0-9]/g, "");
  const suffix = digits.length >= 4 ? digits.slice(-4) : invoiceId.replace(/[^A-Za-z0-9]/g, "").slice(-4);
  return `${prefix}${suffix}`;
}

export function buildBankTransferDetails(
  supplier: SupplierProfile,
  invoiceId: string,
  residualInr: number,
): BankTransferDetails {
  return {
    beneficiaryName: supplier.name,
    virtualAccountNumber: buildVirtualAccountNumber(supplier.virtualAccountPrefix, invoiceId),
    ifsc: supplier.ifsc,
    amountInr: residualInr,
    reference: invoiceId,
  };
}

export function resolvePaymentRail(
  residualInr: number,
  facts: Map<string, FactEntry>,
): RailDecision {
  const upiCapFact = getFact("upi_per_txn_cap_inr", facts);
  const upiPerTxnCapInr =
    isUsable("upi_per_txn_cap_inr", facts) && typeof upiCapFact?.value === "number"
      ? upiCapFact.value
      : 100000;

  const rtgsFact = getFact("rtgs_min_inr", facts);
  const rtgsMinVerified =
    isUsable("rtgs_min_inr", facts) && typeof rtgsFact?.value === "number";
  const rtgsMinInr = rtgsMinVerified ? (rtgsFact.value as number) : null;

  const qrShareFact = getFact("upi_qr_share_cap_inr", facts);
  const qrShareCapInr =
    isUsable("upi_qr_share_cap_inr", facts) && typeof qrShareFact?.value === "number"
      ? qrShareFact.value
      : null;

  const dailyLimitNote = "Your bank may apply its own daily UPI limit.";

  if (residualInr <= 0) {
    return {
      primary: "PAID",
      primaryLabel: "Paid",
      upiEnabled: false,
      upiDisabledTooltip: null,
      showBankTransfer: false,
      bankTransferLabel: "",
      showStagedPlanHint: false,
      dailyLimitNote,
      qrShareCapInr,
      upiPerTxnCapInr,
      rtgsMinInr,
      rtgsMinVerified,
    };
  }

  if (residualInr <= upiPerTxnCapInr) {
    return {
      primary: "UPI",
      primaryLabel: "UPI",
      upiEnabled: true,
      upiDisabledTooltip: null,
      showBankTransfer: true,
      bankTransferLabel: "Bank transfer (NEFT) — some banks set lower UPI limits",
      showStagedPlanHint: false,
      dailyLimitNote,
      qrShareCapInr,
      upiPerTxnCapInr,
      rtgsMinInr,
      rtgsMinVerified,
    };
  }

  const upiDisabledTooltip = `UPI is disabled above the ${formatInr(upiPerTxnCapInr)} per-transaction cap. Use bank transfer instead.`;

  if (!rtgsMinVerified || rtgsMinInr === null) {
    return {
      primary: "NEFT_OR_RTGS",
      primaryLabel: "NEFT or RTGS",
      upiEnabled: false,
      upiDisabledTooltip,
      showBankTransfer: true,
      bankTransferLabel: "Bank transfer (NEFT or RTGS)",
      showStagedPlanHint: true,
      dailyLimitNote,
      qrShareCapInr,
      upiPerTxnCapInr,
      rtgsMinInr: null,
      rtgsMinVerified: false,
    };
  }

  if (residualInr >= rtgsMinInr) {
    return {
      primary: "RTGS",
      primaryLabel: "RTGS (NEFT backup)",
      upiEnabled: false,
      upiDisabledTooltip,
      showBankTransfer: true,
      bankTransferLabel: "Bank transfer: RTGS primary, NEFT backup",
      showStagedPlanHint: false,
      dailyLimitNote,
      qrShareCapInr,
      upiPerTxnCapInr,
      rtgsMinInr,
      rtgsMinVerified: true,
    };
  }

  return {
    primary: "NEFT",
    primaryLabel: "NEFT",
    upiEnabled: false,
    upiDisabledTooltip,
    showBankTransfer: true,
    bankTransferLabel: "Bank transfer (NEFT)",
    showStagedPlanHint: true,
    dailyLimitNote,
    qrShareCapInr,
    upiPerTxnCapInr,
    rtgsMinInr,
    rtgsMinVerified: true,
  };
}