export function calculateInterest(
  residualInr: number,
  daysPastDue: number,
  ratePct: number,
): number {
  if (
    !Number.isFinite(residualInr) ||
    !Number.isFinite(daysPastDue) ||
    !Number.isFinite(ratePct) ||
    residualInr <= 0 ||
    daysPastDue <= 0 ||
    ratePct <= 0
  ) {
    return 0;
  }

  const r = ratePct / 100 / 12;
  const fullMonths = Math.floor(daysPastDue / 30);
  const remDays = daysPastDue % 30;
  const amount =
    residualInr * Math.pow(1 + r, fullMonths) * (1 + (r * remDays) / 30) -
    residualInr;

  return Math.floor(amount * 100 + 0.5 + 1e-9) / 100;
}