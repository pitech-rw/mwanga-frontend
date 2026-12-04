import { DEFAULT_CURRENCY } from "./default-currency";

export type SwapRevenuePreset = "month" | "days" | "all";

export type SwapRevenueTotals = {
  netRevenue: number;
  netVat: number;
};

export function swapRevenueRangeSearch(preset: SwapRevenuePreset): string {
  if (preset === "all") {
    return "";
  }

  const now = new Date();
  const from =
    preset === "month"
      ? new Date(now.getFullYear(), now.getMonth(), 1)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
  const to =
    preset === "month"
      ? new Date(now.getFullYear(), now.getMonth() + 1, 1)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  const params = new URLSearchParams({
    from: from.toISOString(),
    to: to.toISOString(),
  });
  return `?${params.toString()}`;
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