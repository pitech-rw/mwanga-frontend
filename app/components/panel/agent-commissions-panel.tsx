"use client";

import { useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import {
  formatCommissionMoney,
  formatCommissionRate,
  parseMyCommissionReport,
  type MyCommissionReport,
  type MyCommissionRow,
} from "@/lib/agent-commissions";
import { translateEnum } from "@/lib/i18n/translate";
import { swapRevenueRangeSearch } from "@/lib/swap-revenue";
import { useLocale } from "@/app/components/misc/locale";
import { PeriodPresets, type PeriodPreset } from "@/app/components/misc/period-presets";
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
  error: string | null;
};

/** The signed-in agent's commission for a period: totals, then one row per top-up. */
export function AgentCommissionsPanel({ reloadKey = 0, onForbidden }: AgentCommissionsPanelProps) {
  const { t, locale } = useLocale();
  const [preset, setPreset] = useState<PeriodPreset>("month");
  // Tagged with what was asked for, so one period's figures never show under another.
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await authFetch(`/agents/me/commissions${swapRevenueRangeSearch(preset)}`);
        if (response.status === 401 || response.status === 403) {
          if (active) {
            onForbidden?.();
          }
          return;
        }
        const result = response.ok
          ? { report: parseMyCommissionReport(await response.json()), error: null }
          : { report: null, error: await userMessageFromResponse("load", response) };
        if (active) {
          setLoaded({ preset, reloadKey, ...result });
        }
      } catch {
        if (active) {
          setLoaded({ preset, reloadKey, report: null, error: userMessageForNetwork("load") });
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [preset, reloadKey, onForbidden]);

  const current = loaded && loaded.preset === preset && loaded.reloadKey === reloadKey ? loaded : null;
  const report = current?.report ?? null;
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

  const figure = (value: string) => (report ? value : "—");
  const money = (amount: number) => formatCommissionMoney(amount, locale, currency);

  return (
    <div className="revenue-screen">
      <PeriodPresets value={preset} onChange={setPreset} />

      <section className="stats">
        <article className="card stat">
          <span>{t("commissions.mine.earned")}</span>
          <strong>{figure(money(report?.totals.commission ?? 0))}</strong>
        </article>
        <article className="card stat">
          <span>{t("commissions.mine.topUps")}</span>
          <strong>{figure((report?.totals.topUps ?? 0).toLocaleString(locale))}</strong>
        </article>
        <article className="card stat">
          <span>{t("commissions.mine.cashCollected")}</span>
          <strong>{figure(money(report?.totals.cashCollected ?? 0))}</strong>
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
        />
      </article>
    </div>
  );
}
