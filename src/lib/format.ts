const INR_NO_PAISE = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const INR_TWO_DECIMALS = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return "₹0";
  return INR_NO_PAISE.format(Math.round(amount));
}

export function formatInrExact(amount: number): string {
  if (!Number.isFinite(amount)) return "₹0.00";
  return INR_TWO_DECIMALS.format(amount);
}

export function formatIndianScale(amount: number): string {
  if (!Number.isFinite(amount)) return "₹0";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(2)} lakh`;
  }
  return formatInr(amount);
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "0%";
  return `${value.toFixed(decimals)}%`;
}