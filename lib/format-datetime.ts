/** Local calendar date for detail modals (no time component). */
export function formatDetailLocalDate(value: unknown): string | null {
  const instant = parseInstant(value);
  if (instant == null) {
    return null;
  }
  return instant.toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** Local date + time for detail fields (replaces raw ISO / UTC strings). */
export function formatDetailLocalDateTime(value: unknown): string | null {
  const instant = parseInstant(value);
  if (instant == null) {
    return null;
  }
  return instant.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function parseInstant(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) {
      return new Date(ms);
    }
  }
  return null;
}

/** Short date + time for data tables (aligned with swap / ledger lists). */
export function formatTableDateTime(value: unknown): string | null {
  const instant = parseInstant(value);
  if (instant == null) {
    return null;
  }
  return instant.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
}

export function isTableDateFieldKey(key: string): boolean {
  return key === "createdAt" || key === "updatedAt" || key === "receivedAt" || /At$/.test(key);
}