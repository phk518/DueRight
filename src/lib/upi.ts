export function formatUpiTransactionRef(invoiceId: string): string {
  return invoiceId.replace(/[/-]/g, "");
}

export function buildUpiPayUri(params: {
  vpa: string;
  payeeName: string;
  invoiceId: string;
  residualInr: number;
}): string {
  const pa = encodeURIComponent(params.vpa);
  const pn = encodeURIComponent(params.payeeName);
  const tr = formatUpiTransactionRef(params.invoiceId);
  const tn = encodeURIComponent(`Inv ${params.invoiceId}`);
  const am = Math.max(0, params.residualInr).toFixed(2);
  return `upi://pay?pa=${pa}&pn=${pn}&tr=${tr}&tn=${tn}&am=${am}&cu=INR`;
}