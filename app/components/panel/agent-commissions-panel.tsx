"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatCommissionMoney,
  formatCommissionRate,
  parseMyCommissionReport,
  type MyCommissionReport,
  type MyCommissionRow,
} from "@/lib/agent-commissions";
import { translateEnum } from "@/lib/i18n/translate";
import { fetchPeriodReport } from "@/lib/period-report";
import { rangeQuery } from "@/lib/periods";
import { useLocale } from "@/app/components/misc/locale";
import { PeriodComparison, PeriodPresets, type PeriodPreset } from "@/app/components/misc/period-presets";
import { ReceiptView } from "@/app/components/misc/receipt-view";
import { SlideOverDrawer } from "@/app/components/misc/slide-over-drawer";
import { formatLocalDateTime } from "@/app/components/modal/detail-parts";
import { DataTable, type Column } from "@/app/components/table/data-table";

type AgentCommissionsPanelProps = {
  reloadKey?: number;
  onForbidden?: () => void;
};

type Loaded = {
  preset: PeriodPreset;
  reloadKey: number;
  report: MyCommissionReport | null;
  /** The period compared with, for the lines under the figures. */
  previous: MyCommissionReport | null;
  error: string | null;
};

/** The signed-in agent's commission for a period: totals, then one row per top-up. */
export function AgentCommissionsPanel({ reloadKey = 0, onForbidden }: AgentCommissionsPanelProps) {
  const { t, locale } = useLocale();
  const [preset, setPreset] = useState<PeriodPreset>("today");
  // Tagged with what was asked for, so one period's figures never show under another.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [receiptNumber, setReceiptNumber] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await fetchPeriodReport(
        preset,
        (range) => `/agents/me/commissions${rangeQuery(range)}`,
        parseMyCommissionReport,
      );
      if (!active) {
        return;
      }
      if (result.kind === "forbidden") {
        onForbidden?.();
      } else if (result.kind === "error") {
        setLoaded({ preset, reloadKey, report: null, previous: null, error: result.error });
      } else {
        setLoaded({ preset, reloadKey, report: result.current, previous: result.previous, error: null });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [preset, reloadKey, onForbidden]);

  const current = loaded && loaded.preset === preset && loaded.reloadKey === reloadKey ? loaded : null;
  const report = current?.report ?? null;
  const previous = current?.previous?.totals;
  const error = current?.error ?? null;
  // Neither depends on the period: keep the last known values while another period loads.
  const rateBps = report?.rateBps ?? loaded?.report?.rateBps ?? null;
  const currency = report?.currency ?? loaded?.report?.currency;

  const columns = useMemo((): Column<MyCommissionRow>[] => {
    const money = (amount: number) => formatCommissionMoney(amount, locale, currency);
    return [
      {
        key: "createdAt",
        header: t("commissions.col.date"),
        sortValue: (row) => row.createdAt,
        searchValue: (row) => formatLocalDateTime(row.createdAt, locale),
        render: (row) => formatLocalDateTime(row.createdAt, locale),
      },
      {
        key: "receiptNumber",
        header: t("commissions.col.receipt"),
        sortValue: (row) => row.receiptNumber,
        render: (row) => row.receiptNumber,
      },
      {
        key: "customer",
        header: t("commissions.col.customer"),
        sortValue: (row) => row.customerName,
        searchValue: (row) => `${row.customerName} ${translateEnum(locale, row.customerKind)}`,
        render: (row) => `${row.customerName || "—"} (${translateEnum(locale, row.customerKind)})`,
      },
      {
        key: "cashCollected",
        header: t("commissions.col.cashCollected"),
        align: "right",
        sortValue: (row) => row.cashCollected,
        render: (row) => money(row.cashCollected),
      },
      {
        key: "rate",
        header: t("commissions.col.rate"),
        align: "right",
        sortValue: (row) => row.rateBps,
        render: (row) => formatCommissionRate(row.rateBps, locale),
      },
      {
        key: "commission",
        header: t("commissions.col.commission"),
        align: "right",
        sortValue: (row) => row.commission,
        render: (row) => money(row.commission),
      },
    ];
  }, [currency, locale, t]);

  const money = (amount: number) => formatCommissionMoney(amount, locale, currency);
  const count = (value: number) => value.toLocaleString(locale);

  return (
    <div className="revenue-screen">
      <PeriodPresets value={preset} onChange={setPreset} />

      <section className="stats">
        <article className="card stat">
          <span>{t("commissions.mine.earned")}</span>
          <strong>{report ? money(report.totals.commission) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.totals.commission} previous={previous?.commission} format={money} />
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("commissions.mine.topUps")}</span>
          <strong>{report ? count(report.totals.topUps) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.totals.topUps} previous={previous?.topUps} format={count} />
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("commissions.mine.cashCollected")}</span>
          <strong>{report ? money(report.totals.cashCollected) : "—"}</strong>
          {report ? (
            <PeriodComparison
              preset={preset}
              current={report.totals.cashCollected}
              previous={previous?.cashCollected}
              format={money}
            />
          ) : null}
        </article>
      </section>

      {rateBps != null ? (
        <p className="revenue-caption">
          {rateBps > 0
            ? t("commissions.mine.caption", { rate: formatCommissionRate(rateBps, locale) })
            : t("commissions.mine.captionOff")}
        </p>
      ) : null}

      {report?.truncated ? (
        <div className="banner" role="status">
          <p>{t("commissions.mine.truncated", { count: report.rows.length })}</p>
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
          rows={report?.rows ?? []}
          rowKey={(row) => row.receiptNumber}
          loading={current == null}
          empty={error ? t("table.emptyLoadError") : t("commissions.mine.empty")}
          searchPlaceholder={t("commissions.mine.search")}
          defaultSortKey="createdAt"
          defaultSortDirection="desc"
          defaultPageSize={25}
          pageSizeOptions={[25, 50, 100]}
          onRowClick={(row) => setReceiptNumber(row.receiptNumber)}
        />
      </article>

      <SlideOverDrawer
        open={receiptNumber !== null}
        title={t("receipts.titleNumber", { number: receiptNumber ?? "" })}
        onClose={() => setReceiptNumber(null)}
        footer={
          <button type="button" className="btn" onClick={() => setReceiptNumber(null)}>
            {t("common.close")}
          </button>
        }
      >
        {receiptNumber ? <ReceiptView key={receiptNumber} receiptNumber={receiptNumber} source="agent" /> : null}
      </SlideOverDrawer>
    </div>
  );
}
