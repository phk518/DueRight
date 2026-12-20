const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(dateStr: string): boolean {
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function parseIsoDateUtcMs(dateStr: string): number {
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid ISO date: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  return utc.getTime();
}

export function formatIsoDateUtc(ms: number): string {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const ms = parseIsoDateUtcMs(dateStr);
  const dayMs = 86_400_000;
  return formatIsoDateUtc(ms + Math.trunc(days) * dayMs);
}

export function diffDaysIso(laterDateStr: string, earlierDateStr: string): number {
  const laterMs = parseIsoDateUtcMs(laterDateStr);
  const earlierMs = parseIsoDateUtcMs(earlierDateStr);
  return Math.round((laterMs - earlierMs) / 86_400_000);
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatDateDisplay(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return dateStr;
  }
  const dd = String(day).padStart(2, "0");
  return `${dd} ${MONTHS_SHORT[month - 1]} ${year}`;
}