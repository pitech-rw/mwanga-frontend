"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { authFetch } from "../lib/auth";
import { userMessageForNetwork, userMessageFromResponse } from "../lib/api-errors";
import { DEFAULT_CURRENCY } from "../lib/default-currency";
import { DataTable, type Column } from "./data-table";
import { useLocale, useT } from "./locale";

type RevenuePreset = "month" | "days" | "all";

type DailyRow = {
  date: string;
  swapsCaptured: number;
  feeRevenue: number;
  vat: number;
  refundedRevenue: number;
  netRevenue: number;
};

type SwapRevenueResponse = {
  daily: DailyRow[];
  totals: {
    netRevenue: number;
    netVat: number;
  };
  mismatches: unknown[];
};

type RevenuePanelProps = {
  onForbidden?: () => void;
};

const PRESETS: RevenuePreset[] = ["month", "days", "all"];

function rangeSearch(preset: RevenuePreset): string {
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

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: DEFAULT_CURRENCY }).format(amount);
}

function formatDay(isoDate: string, locale: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) {
    return isoDate;
  }
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(locale, {
    timeZone: "UTC",
    dateStyle: "medium",
  });
}

export function RevenuePanel({ onForbidden }: RevenuePanelProps) {
  const t = useT();
  const { locale } = useLocale();
  const [preset, setPreset] = useState<RevenuePreset>("month");
  const [daily, setDaily] = useState<DailyRow[]>([]);
  const [netRevenue, setNetRevenue] = useState(0);
  const [netVat, setNetVat] = useState(0);
  const [mismatchCount, setMismatchCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch(`/reconciliation/swap-revenue${rangeSearch(preset)}`);
      if (response.status === 401 || response.status === 403) {
        onForbidden?.();
        return;
      }
      if (!response.ok) {
        setError(await userMessageFromResponse("load", response));
        setDaily([]);
        return;
      }
      const data = (await response.json()) as SwapRevenueResponse;
      const rows = Array.isArray(data.daily) ? data.daily : [];
      setDaily(
        rows.map((row) => ({
          date: String(row.date),
          swapsCaptured: asNumber(row.swapsCaptured),
          feeRevenue: asNumber(row.feeRevenue),
          vat: asNumber(row.vat),
          refundedRevenue: asNumber(row.refundedRevenue),
          netRevenue: asNumber(row.netRevenue),
        })),
      );
      setNetRevenue(asNumber(data.totals?.netRevenue));
      setNetVat(asNumber(data.totals?.netVat));
      setMismatchCount(Array.isArray(data.mismatches) ? data.mismatches.length : 0);
    } catch {
      setError(userMessageForNetwork("load"));
      setDaily([]);
    } finally {
      setLoading(false);
    }
  }, [onForbidden, preset]);

  useEffect(() => {
    void load();
  }, [load]);

  const swapCount = daily.reduce((sum, row) => sum + row.swapsCaptured, 0);
  const figuresPending = (loading && daily.length === 0) || error != null;

  const columns = useMemo((): Column<DailyRow>[] => {
    return [
      {
        key: "date",
        header: t("revenue.col.date"),
        sortable: true,
        sortValue: (row) => row.date,
        render: (row) => formatDay(row.date, locale),
      },
      {
        key: "swaps",
        header: t("revenue.col.swaps"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.swapsCaptured,
        render: (row) => row.swapsCaptured.toLocaleString(locale),
      },
      {
        key: "fees",
        header: t("revenue.col.fees"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.feeRevenue,
        render: (row) => formatMoney(row.feeRevenue, locale),
      },
      {
        key: "vat",
        header: t("revenue.col.vat"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.vat,
        render: (row) => formatMoney(row.vat, locale),
      },
      {
        key: "refunded",
        header: t("revenue.col.refunded"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.refundedRevenue,
        render: (row) => formatMoney(row.refundedRevenue, locale),
      },
      {
        key: "net",
        header: t("revenue.col.net"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.netRevenue,
        render: (row) => formatMoney(row.netRevenue, locale),
      },
    ];
  }, [locale, t]);

  const presetLabel: Record<RevenuePreset, string> = {
    month: t("revenue.presets.month"),
    days: t("revenue.presets.days"),
    all: t("revenue.presets.all"),
  };

  return (
    <div className="revenue-screen">
      <div className="revenue-presets" role="group" aria-label={t("revenue.presets.label")}>
        {PRESETS.map((id) => (
          <button
            key={id}
            type="button"
            className={id === preset ? "btn primary" : "btn"}
            aria-pressed={id === preset}
            onClick={() => setPreset(id)}
          >
            {presetLabel[id]}
          </button>
        ))}
      </div>

      <section className="stats">
        <article className="card stat">
          <span>{t("revenue.netFees")}</span>
          <strong>{figuresPending ? "—" : formatMoney(netRevenue, locale)}</strong>
        </article>
        <article className="card stat">
          <span>{t("revenue.vat")}</span>
          <strong>{figuresPending ? "—" : formatMoney(netVat, locale)}</strong>
        </article>
        <article className="card stat">
          <span>{t("revenue.swaps")}</span>
          <strong>{figuresPending ? "—" : swapCount.toLocaleString(locale)}</strong>
        </article>
      </section>

      <p className="revenue-caption">{t("revenue.caption")}</p>

      {mismatchCount > 0 ? (
        <div className="banner" role="status">
          <p>{t("revenue.mismatch", { count: mismatchCount })}</p>
        </div>
      ) : null}

      {error ? (
        <p className="resource-error" role="alert">
          {error}
        </p>
      ) : null}

      <article className="card panel">
        <DataTable
          className="data-table-panel"
          columns={columns}
          rows={daily}
          rowKey={(row) => row.date}
          loading={loading}
          empty={error ? t("table.emptyLoadError") : t("revenue.empty")}
          showSearch={false}
          defaultSortKey="date"
          defaultSortDirection="desc"
          defaultPageSize={31}
        />
      </article>
    </div>
  );
}
