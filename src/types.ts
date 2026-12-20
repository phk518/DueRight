export type FactStatus = "primary" | "secondary" | "assumption" | "unverified" | "contradicted";

export interface FactEntry {
  id: string;
  topic?: string;
  statement: string;
  value: number | string | boolean;
  unit?: string;
  status: FactStatus;
  effective_from?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  source_published?: string | null;
  checked_on?: string | null;
  notes?: string | null;
  claim_ref?: string;
}

export type FactBadgeLabel = "Primary" | "Secondary" | "Unverified";

export interface RoiDefaults {
  revenueInr: number;
  b2bCreditShare: number;
  baselineDsoDays: number;
}

export interface AssumptionsConfig {
  taxAdvisoryBuyerTypes: string[];
  wcRateBankCcPct: number;
  wcRateBlendedPct: number;
  roiDsoScenariosDays: number[];
  planPriceInrMonth: number;
  roiDefaults: RoiDefaults;
  dsoWindowDays: number;
  fallbackMedianInvoiceInr: number;
}

export type InvoiceStatus = "OPEN" | "PARTIAL" | "PAID";

export type BuyerEntityType = "Company" | "LLP" | "Proprietorship" | "Partnership" | "Other";

export interface InvoiceRecord {
  invoice_id: string;
  buyer_id: string;
  buyer_name: string;
  buyer_entity_type: BuyerEntityType;
  invoice_date: string;
  acceptance_date: string | null;
  written_credit_days: number;
  due_date: string;
  invoice_amount_inr: number;
  amount_paid_inr: number;
  status: InvoiceStatus;
  past_invoice_count: number;
  buyer_avg_past_delay_days: number;
  buyer_late_invoice_share: number;
  buyer_avg_invoice_inr: number;
  written_objection_open: boolean;
  ptp_date: string | null;
  wa_opt_in: boolean;
  wa_opted_out: boolean;
}

export type SupplierTier = "Micro" | "Small" | "Medium";
export type SupplierActivity = "Manufacturing" | "Service" | "Trading";

export interface SupplierProfile {
  name: string;
  city: string;
  state: string;
  udyamTier: SupplierTier;
  activity: SupplierActivity;
  udyamNumber: string;
  udyamRegistrationDate: string;
  gstin: string;
  demoVpa: string;
  virtualAccountPrefix: string;
  ifsc: string;
}

export type StageId = "T-3" | "DUE" | "PLUS_7" | "PLUS_15";
export type MessageChannel = "WhatsApp" | "Email";

export interface WorkflowStageConfig {
  id: StageId;
  label: string;
  offsetDays: number;
  enabled: boolean;
  channels: MessageChannel[];
  highRiskOnly?: boolean;
}

export interface MessageLogEntry {
  id: string;
  invoice_id: string;
  stage: StageId;
  channel: MessageChannel;
  sentOn: string;
  body: string;
  status: "SIMULATED_SENT";
}

export interface PersistedStateV1 {
  schemaVersion: 1;
  invoices: InvoiceRecord[];
  supplier: SupplierProfile;
  settings: {
    stages: WorkflowStageConfig[];
  };
  messages: MessageLogEntry[];
  asOf: string;
}