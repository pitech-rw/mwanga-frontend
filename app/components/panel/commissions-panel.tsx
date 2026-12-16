"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatCommissionMoney,
  parseAgentCommissionsReport,
  type AgentCommissionSummary,
  type AgentCommissionsReport,
} from "@/lib/agent-commissions";
import { fetchPeriodReport } from "@/lib/period-report";
import { rangeQuery } from "@/lib/periods";
import { Badge } from "@/app/components/badge/badge";
import { useLocale } from "@/app/components/misc/locale";
import { PeriodComparison, PeriodPresets, type PeriodPreset } from "@/app/components/misc/period-presets";
import { AgentStatementModal, type StatementAgent } from "@/app/components/modal/agent-statement-modal";
import { DataTable, type Column } from "@/app/components/table/data-table";

type CommissionsPanelProps = {
  onForbidden?: () => void;
};

type Loaded = {
  preset: PeriodPreset;
  report: AgentCommissionsReport | null;
  /** The period compared with, for the lines under the figures. */
  previous: AgentCommissionsReport | null;
  error: string | null;
};

/** Finance view: commission paid to each agent for a period; an agent opens their statement. */
export function CommissionsPanel({ onForbidden }: CommissionsPanelProps) {
  const { t, locale } = useLocale();
  const [preset, setPreset] = useState<PeriodPreset>("today");
  // Tagged with the period asked for, so one period's figures never show under another.
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [statementAgent, setStatementAgent] = useState<StatementAgent | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await fetchPeriodReport(
        preset,
        (range) => `/reconciliation/agent-commissions${rangeQuery(range)}`,
        parseAgentCommissionsReport,
      );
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
  const previous = current?.previous?.totals;
  const error = current?.error ?? null;

  const columns = useMemo((): Column<AgentCommissionSummary>[] => {
    return [
      {
        key: "name",
        header: t("commissions.col.agent"),
        sortValue: (row) => row.name,
        render: (row) => row.name || "—",
      },
      {
        key: "status",
        header: t("commissions.col.status"),
        sortValue: (row) => row.status,
        render: (row) => <Badge status={row.status} />,
      },
      {
        key: "topUps",
        header: t("commissions.col.topUps"),
        align: "right",
        sortValue: (row) => row.topUps,
        render: (row) => row.topUps.toLocaleString(locale),
      },
      {
        key: "cashCollected",
        header: t("commissions.col.cashCollected"),
        align: "right",
        sortValue: (row) => row.cashCollected,
        render: (row) => formatCommissionMoney(row.cashCollected, locale, row.currency),
      },
      {
        key: "commission",
        header: t("commissions.col.commission"),
        align: "right",
        sortValue: (row) => row.commission,
        render: (row) => formatCommissionMoney(row.commission, locale, row.currency),
      },
      {
        key: "floatOnHand",
        header: t("commissions.col.floatOnHand"),
        align: "right",
        sortValue: (row) => row.floatOnHand,
        render: (row) => formatCommissionMoney(row.floatOnHand, locale, row.currency),
      },
    ];
  }, [locale, t]);

  const money = (amount: number) => formatCommissionMoney(amount, locale, report?.currency);
  const count = (value: number) => value.toLocaleString(locale);

  return (
    <div className="revenue-screen">
      <PeriodPresets value={preset} onChange={setPreset} />

      <section className="stats">
        <article className="card stat">
          <span>{t("commissions.staff.paid")}</span>
          <strong>{report ? money(report.totals.commission) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.totals.commission} previous={previous?.commission} format={money} />
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("commissions.staff.topUps")}</span>
          <strong>{report ? count(report.totals.topUps) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.totals.topUps} previous={previous?.topUps} format={count} />
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("commissions.staff.cashCollected")}</span>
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
        <article className="card stat">
          <span>{t("commissions.staff.agents")}</span>
          <strong>{report ? count(report.totals.agents) : "—"}</strong>
          {report ? (
            <PeriodComparison preset={preset} current={report.totals.agents} previous={previous?.agents} format={count} />
          ) : null}
        </article>
      </section>

      <p className="revenue-caption">{t("commissions.staff.caption")}</p>

      {error ? (
        <p className="resource-error" role="alert">
          {error}
        </p>
      ) : null}

      <article className="card panel">
        <DataTable
          className="data-table-panel"
          columns={columns}
          rows={report?.agents ?? []}
          rowKey={(row) => row.agentId}
          loading={current == null}
          empty={error ? t("table.emptyLoadError") : t("commissions.staff.empty")}
          searchPlaceholder={t("commissions.staff.search")}
          defaultSortKey="commission"
          defaultSortDirection="desc"
          defaultPageSize={25}
          pageSizeOptions={[25, 50, 100]}
          onRowClick={(row) => setStatementAgent({ id: row.agentId, name: row.name, status: row.status })}
        />
      </article>

      <AgentStatementModal
        agent={statementAgent}
        preset={preset}
        onClose={() => setStatementAgent(null)}
        onForbidden={onForbidden}
      />
    </div>
  );
}
