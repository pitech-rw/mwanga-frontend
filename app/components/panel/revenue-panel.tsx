"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchPeriodReport } from "@/lib/period-report";
import { formatSwapRevenueMoney, swapRevenuePath } from "@/lib/swap-revenue";
import { DataTable, type Column } from "@/app/components/table/data-table";
import { useLocale } from "@/app/components/misc/locale";
import { PeriodComparison, PeriodPresets, type PeriodPreset } from "@/app/components/misc/period-presets";

type DailyRow = {
  date: string;
  swapsCaptured: number;
  feeRevenue: number;
  vat: number;
  refundedRevenue: number;
  netRevenue: number;
};

type SwapRevenueReport = {
  daily: DailyRow[];
  netRevenue: number;
  netVat: number;
  swaps: number;
  mismatchCount: number;
};

type Loaded = {
  preset: PeriodPreset;
  report: SwapRevenueReport | null;
  /** The period compared with, for the lines under the figures. */
  previous: SwapRevenueReport | null;
  error: string | null;
};

type RevenuePanelProps = {
  onForbidden?: () => void;
};

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function parseSwapRevenue(data: unknown): SwapRevenueReport {
  const record = asRecord(data);
  const totals = asRecord(record.totals);
  const daily = (Array.isArray(record.daily) ? record.daily : []).map((value): DailyRow => {
    const row = asRecord(value);
    return {
      date: String(row.date),
      swapsCaptured: asNumber(row.swapsCaptured),
      feeRevenue: asNumber(row.feeRevenue),
      vat: asNumber(row.vat),
      refundedRevenue: asNumber(row.refundedRevenue),
      netRevenue: asNumber(row.netRevenue),
    };
  });
  return {
    daily,
    netRevenue: asNumber(totals.netRevenue),
    netVat: asNumber(totals.netVat),
    swaps: daily.reduce((sum, row) => sum + row.swapsCaptured, 0),
    mismatchCount: Array.isArray(record.mismatches) ? record.mismatches.length : 0,
  };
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
  const { t, locale } = useLocale();
  const [preset, setPreset] = useState<PeriodPreset>("today");
  // Tagged with the period asked for, so one period's figures never show under another.
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await fetchPeriodReport(preset, swapRevenuePath, parseSwapRevenue);
      if (!active) {
        return;
      }
      if (result.kind === "forbidden") {
        onForbidden?.();
      } else if (result.kind === "error") {
        setLoaded({ preset, report: null, previous: null, error: result.error });
      } else {
        setLoaded({ preset, report: result.current, previous: result.previous, error: null });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [preset, onForbidden]);

  const current = loaded?.preset === preset ? loaded : null;
  const report = current?.report ?? null;
  const previous = current?.previous ?? null;
  const error = current?.error ?? null;
  const money = (amount: number) => formatSwapRevenueMoney(amount, locale);
  const count = (value: number) => value.toLocaleString(locale);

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
        render: (row) => formatSwapRevenueMoney(row.feeRevenue, locale),
      },
      {
        key: "vat",
        header: t("revenue.col.vat"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.vat,
        render: (row) => formatSwapRevenueMoney(row.vat, locale),
      },
      {
        key: "refunded",
        header: t("revenue.col.refunded"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.refundedRevenue,
        render: (row) => formatSwapRevenueMoney(row.refundedRevenue, locale),
      },
      {
        key: "net",
        header: t("revenue.col.net"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.netRevenue,
        render: (row) => formatSwapRevenueMoney(row.netRevenue, locale),
      },
    ];
  }, [locale, t]);

  return (
    <div className="revenue-screen">
      <PeriodPresets value={preset} onChange={setPreset} />

      <section className="stats">
        <article className="card stat">
          <span>{t("revenue.netFees")}</span>
          <strong>{report ? money(report.netRevenue) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.netRevenue} previous={previous?.netRevenue} format={money} />
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("revenue.vat")}</span>
          <strong>{report ? money(report.netVat) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.netVat} previous={previous?.netVat} format={money} />
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("revenue.swaps")}</span>
          <strong>{report ? count(report.swaps) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.swaps} previous={previous?.swaps} format={count} />
          ) : null}
        </article>
      </section>

      <p className="revenue-caption">{t("revenue.caption")}</p>

      {report && report.mismatchCount > 0 ? (
        <div className="banner" role="status">
          <p>{t("revenue.mismatch", { count: report.mismatchCount })}</p>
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
          rows={report?.daily ?? []}
          rowKey={(row) => row.date}
          loading={current == null}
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
