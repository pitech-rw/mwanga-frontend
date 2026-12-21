import { userMessageForNetwork, userMessageFromResponse } from "./api-errors";
import { authFetch } from "./auth";
import { periodRange, previousPeriodRange, type PeriodPreset, type PeriodRange } from "./periods";

export type PeriodReport<T> =
  | { kind: "forbidden" }
  | { kind: "error"; error: string }
  | { kind: "ok"; current: T; previous: T | null };

/**
 * Loads a report for a period and, at the same time, the same report for the period it is compared
 * with (`previousPeriodRange`). The comparison is extra: if it cannot load, `previous` is null and
 * the page still shows the period itself. `previousPath` builds the comparison's URL when it differs
 * (the dashboard leaves out the state-now block there).
 */
export async function fetchPeriodReport<T>(
  preset: PeriodPreset,
  path: (range: PeriodRange | null) => string,
  parse: (data: unknown) => T,
  previousPath: (range: PeriodRange) => string = path,
): Promise<PeriodReport<T>> {
  const now = new Date();
  const previousRange = previousPeriodRange(preset, now);
  const previous = previousRange ? fetchOptional(previousPath(previousRange), parse) : Promise.resolve(null);

  try {
    const response = await authFetch(path(periodRange(preset, now)));
    if (response.status === 401 || response.status === 403) {
      return { kind: "forbidden" };
    }
    if (!response.ok) {
      return { kind: "error", error: await userMessageFromResponse("load", response) };
    }
    const current = parse(await response.json());
    return { kind: "ok", current, previous: await previous };
  } catch {
    return { kind: "error", error: userMessageForNetwork("load") };
  }
}

async function fetchOptional<T>(path: string, parse: (data: unknown) => T): Promise<T | null> {
  try {
    const response = await authFetch(path);
    return response.ok ? parse(await response.json()) : null;
  } catch {
    return null;
  }
}
