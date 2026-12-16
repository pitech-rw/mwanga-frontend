/**
 * Report periods, in the viewer's local time. A period that is still running (today, this week,
 * this month) ends where the period ends; nothing is recorded in the future, so that means "so far".
 */
export type PeriodPreset = "today" | "yesterday" | "week" | "month" | "lastMonth" | "all";

export const PERIOD_PRESETS: readonly PeriodPreset[] = ["today", "yesterday", "week", "month", "lastMonth", "all"];

/** `[from, to)`. */
export type PeriodRange = { from: Date; to: Date };

function startOfDay(date: Date, offsetDays = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays);
}

/** Monday 00:00 of the week `date` falls in, moved by whole weeks. */
function startOfWeek(date: Date, offsetWeeks = 0): Date {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday + offsetWeeks * 7);
}

function startOfMonth(date: Date, offsetMonths = 0): Date {
  return new Date(date.getFullYear(), date.getMonth() + offsetMonths, 1);
}

/** The time a preset covers; `null` for all time. */
export function periodRange(preset: PeriodPreset, now: Date = new Date()): PeriodRange | null {
  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: startOfDay(now, 1) };
    case "yesterday":
      return { from: startOfDay(now, -1), to: startOfDay(now) };
    case "week":
      return { from: startOfWeek(now), to: startOfWeek(now, 1) };
    case "month":
      return { from: startOfMonth(now), to: startOfMonth(now, 1) };
    case "lastMonth":
      return { from: startOfMonth(now, -1), to: startOfMonth(now) };
    case "all":
      return null;
  }
}

/** `now`'s clock time on another day or month (wall clock, so a daylight-saving change does not shift it). */
function sameClockTime(now: Date, offsetDays: number, offsetMonths = 0): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth() + offsetMonths,
    now.getDate() + offsetDays,
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
    now.getMilliseconds(),
  );
}

/**
 * What a preset is compared with; `null` for all time. A running period is set against the same
 * stretch of the one before (today until 14:05 against yesterday until 14:05), never against a whole
 * day, week or month. A finished period is set against the whole period before it.
 */
export function previousPeriodRange(preset: PeriodPreset, now: Date = new Date()): PeriodRange | null {
  switch (preset) {
    case "today":
      return { from: startOfDay(now, -1), to: sameClockTime(now, -1) };
    case "yesterday":
      return { from: startOfDay(now, -2), to: startOfDay(now, -1) };
    case "week":
      return { from: startOfWeek(now, -1), to: sameClockTime(now, -7) };
    case "month": {
      // Last month can be shorter than the part of this month gone by (31 March vs February): then all of it.
      const daysInLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      const to = now.getDate() > daysInLastMonth ? startOfMonth(now) : sameClockTime(now, 0, -1);
      return { from: startOfMonth(now, -1), to };
    }
    case "lastMonth":
      return { from: startOfMonth(now, -2), to: startOfMonth(now, -1) };
    case "all":
      return null;
  }
}

/** `?from=…&to=…` for a range (plus any `extra` parameters); all time sends no bounds. */
export function rangeQuery(range: PeriodRange | null, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(extra);
  if (range) {
    params.set("from", range.from.toISOString());
    params.set("to", range.to.toISOString());
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** The viewer's IANA time zone (e.g. "Africa/Kigali"), so the server counts days the way the viewer does. */
export function browserTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && zone !== "Etc/Unknown" ? zone : "UTC";
  } catch {
    return "UTC";
  }
}
