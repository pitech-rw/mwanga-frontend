import { DEFAULT_CURRENCY } from "./default-currency";
import { browserTimeZone, rangeQuery, type PeriodRange } from "./periods";

export type SwapRevenueTotals = {
  netRevenue: number;
  netVat: number;
};

/** Daily swap revenue for a period (all time when `null`), with days counted in the viewer's time zone. */
export function swapRevenuePath(range: PeriodRange | null): string {
  return `/reconciliation/swap-revenue${rangeQuery(range, { tz: browserTimeZone() })}`;
}

export function parseSwapRevenueTotals(data: unknown): SwapRevenueTotals {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const totals =
    record.totals && typeof record.totals === "object"
      ? (record.totals as Record<string, unknown>)
      : {};
  const netRevenue = Number(totals.netRevenue);
  const netVat = Number(totals.netVat);
  return {
    netRevenue: Number.isFinite(netRevenue) ? netRevenue : 0,
    netVat: Number.isFinite(netVat) ? netVat : 0,
  };
}

export function formatSwapRevenueMoney(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: DEFAULT_CURRENCY }).format(amount);
}