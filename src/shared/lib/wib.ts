export const WIB_TIMEZONE = "Asia/Jakarta";
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export type TaskDbStatus = "todo" | "in_progress" | "in_review" | "done" | "cancelled";
export type TaskDisplayStatus = TaskDbStatus | "overdue";

export interface TaskUrgencyInfo {
  isOverdue: boolean;
  daysRemaining: number;
  urgencyLabel: string;
  urgencyTone: "red" | "amber" | "green" | "slate" | "blue";
  effectiveStatus: TaskDisplayStatus;
}

export function nowIsoUtc(now: Date = new Date()): string {
  return now.toISOString();
}

/**
 * Converts a Date or ISO timestamp to YYYY-MM-DD in Asia/Jakarta (WIB / UTC+7).
 */
export function toWibDateString(input: Date | string = new Date()): string {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const date = typeof input === "string" ? new Date(input) : input;
  const wibDate = new Date(date.getTime() + WIB_OFFSET_MS);
  return wibDate.toISOString().slice(0, 10);
}

/**
 * Returns current date string YYYY-MM-DD in Asia/Jakarta (WIB).
 */
export function getTodayWib(now: Date = new Date()): string {
  return toWibDateString(now);
}

/**
 * Adds or subtracts days from a YYYY-MM-DD string reliably without DST drift.
 */
export function addDaysWib(dateStr: string, days: number): string {
  const [yStr, mStr, dStr] = dateStr.split("-");
  const utcMs = Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + days);
  return new Date(utcMs).toISOString().slice(0, 10);
}

/**
 * Computes signed day difference (targetDate - baseDate) in whole calendar days.
 */
export function diffDaysWib(targetDate: string, baseDate: string = getTodayWib()): number {
  const [ty, tm, td] = targetDate.split("-").map(Number);
  const [by, bm, bd] = baseDate.split("-").map(Number);
  const targetMs = Date.UTC(ty ?? 2026, (tm ?? 1) - 1, td ?? 1);
  const baseMs = Date.UTC(by ?? 2026, (bm ?? 1) - 1, bd ?? 1);
  return Math.round((targetMs - baseMs) / 86_400_000);
}

/**
 * Real-time WIB deadline evaluator. Never trusts stale DB "overdue" flags.
 */
export function computeTaskUrgency(
  deadlineDate: string | null | undefined,
  status: TaskDbStatus,
  todayWib: string = getTodayWib(),
): TaskUrgencyInfo {
  if (status === "done") {
    return {
      isOverdue: false,
      daysRemaining: 0,
      urgencyLabel: "Completed",
      urgencyTone: "green",
      effectiveStatus: "done",
    };
  }
  if (status === "cancelled") {
    return {
      isOverdue: false,
      daysRemaining: 0,
      urgencyLabel: "Cancelled",
      urgencyTone: "slate",
      effectiveStatus: "cancelled",
    };
  }
  if (!deadlineDate) {
    return {
      isOverdue: false,
      daysRemaining: 999,
      urgencyLabel: "No deadline",
      urgencyTone: "slate",
      effectiveStatus: status,
    };
  }

  const daysRemaining = diffDaysWib(deadlineDate, todayWib);
  if (daysRemaining < 0) {
    const lateDays = Math.abs(daysRemaining);
    return {
      isOverdue: true,
      daysRemaining,
      urgencyLabel: lateDays === 1 ? "1 day overdue" : `${lateDays} days overdue`,
      urgencyTone: "red",
      effectiveStatus: "overdue",
    };
  }
  if (daysRemaining === 0) {
    return {
      isOverdue: false,
      daysRemaining: 0,
      urgencyLabel: "Due today",
      urgencyTone: "red",
      effectiveStatus: status,
    };
  }
  if (daysRemaining === 1) {
    return {
      isOverdue: false,
      daysRemaining: 1,
      urgencyLabel: "Due tomorrow",
      urgencyTone: "red",
      effectiveStatus: status,
    };
  }
  if (daysRemaining <= 3) {
    return {
      isOverdue: false,
      daysRemaining,
      urgencyLabel: `${daysRemaining} days left`,
      urgencyTone: "amber",
      effectiveStatus: status,
    };
  }
  return {
    isOverdue: false,
    daysRemaining,
    urgencyLabel: `${daysRemaining} days left`,
    urgencyTone: "green",
    effectiveStatus: status,
  };
}

const EN_MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const EN_MONTHS_SHORT = [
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
];

export function formatWibDate(
  input: string | null | undefined,
  variant: "long" | "short" | "datetime" = "long",
): string {
  if (!input) return "-";
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split("-").map(Number);
    const monthName =
      variant === "short" ? EN_MONTHS_SHORT[(m ?? 1) - 1] : EN_MONTHS_LONG[(m ?? 1) - 1];
    return `${d} ${monthName ?? ""} ${y}`;
  }
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return input;
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  const d = wib.getUTCDate();
  const m = wib.getUTCMonth();
  const y = wib.getUTCFullYear();
  const monthName = variant === "short" ? EN_MONTHS_SHORT[m] : EN_MONTHS_LONG[m];
  if (variant === "datetime") {
    const hh = String(wib.getUTCHours()).padStart(2, "0");
    const mm = String(wib.getUTCMinutes()).padStart(2, "0");
    return `${d} ${monthName ?? ""} ${y}, ${hh}:${mm} WIB`;
  }
  return `${d} ${monthName ?? ""} ${y}`;
}

export function formatWibRange(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatWibDate(startDate, "long");
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  if (sy === ey && sm === em) {
    return `${sd}–${ed} ${EN_MONTHS_LONG[(sm ?? 1) - 1] ?? ""} ${sy}`;
  }
  return `${formatWibDate(startDate, "short")} – ${formatWibDate(endDate, "short")}`;
}

export const ACADEMIC_MONTHS = [
  { month: 7, name: "July", short: "Jul" },
  { month: 8, name: "August", short: "Aug" },
  { month: 9, name: "September", short: "Sep" },
  { month: 10, name: "October", short: "Oct" },
  { month: 11, name: "November", short: "Nov" },
  { month: 12, name: "December", short: "Dec" },
  { month: 1, name: "January", short: "Jan" },
  { month: 2, name: "February", short: "Feb" },
  { month: 3, name: "March", short: "Mar" },
  { month: 4, name: "April", short: "Apr" },
  { month: 5, name: "May", short: "May" },
  { month: 6, name: "June", short: "Jun" },
] as const;
