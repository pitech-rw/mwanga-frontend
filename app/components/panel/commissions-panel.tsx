"use client";

import { useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import {
  formatCommissionMoney,
  parseAgentCommissionsReport,
  type AgentCommissionSummary,
  type AgentCommissionsReport,
} from "@/lib/agent-commissions";
import { swapRevenueRangeSearch } from "@/lib/swap-revenue";
import { Badge } from "@/app/components/badge/badge";
import { useLocale } from "@/app/components/misc/locale";
import { PeriodPresets, type PeriodPreset } from "@/app/components/misc/period-presets";
import { AgentStatementModal, type StatementAgent } from "@/app/components/modal/agent-statement-modal";
import { DataTable, type Column } from "@/app/components/table/data-table";

type CommissionsPanelProps = {
  onForbidden?: () => void;
};

type Loaded = {
  preset: PeriodPreset;
  report: AgentCommissionsReport | null;
  error: string | null;
};

/** Finance view: commission paid to each agent for a period; an agent opens their statement. */
export function CommissionsPanel({ onForbidden }: CommissionsPanelProps) {
  const { t, locale } = useLocale();
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [statementAgent, setStatementAgent] = useState<StatementAgent | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await authFetch(`/reconciliation/agent-commissions${swapRevenueRangeSearch(preset)}`);
        if (response.status === 401 || response.status === 403) {
          if (active) {
            onForbidden?.();
          }
          return;
        }
        const result = response.ok
          ? { report: parseAgentCommissionsReport(await response.json()), error: null }
          : { report: null, error: await userMessageFromResponse("load", response) };
        if (active) {
          setLoaded({ preset, ...result });
        }
      } catch {
        if (active) {
          setLoaded({ preset, report: null, error: userMessageForNetwork("load") });
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [preset, onForbidden]);

  const current = loaded?.preset === preset ? loaded : null;
  const report = current?.report ?? null;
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

  const figure = (value: string) => (report ? value : "—");
  const money = (amount: number) => formatCommissionMoney(amount, locale, report?.currency);

  return (
    <div className="revenue-screen">
      <PeriodPresets value={preset} onChange={setPreset} />

      <section className="stats">
        <article className="card stat">
          <span>{t("commissions.staff.paid")}</span>
          <strong>{figure(money(report?.totals.commission ?? 0))}</strong>
        </article>
        <article className="card stat">
          <span>{t("commissions.staff.topUps")}</span>
          <strong>{figure((report?.totals.topUps ?? 0).toLocaleString(locale))}</strong>
        </article>
        <article className="card stat">
          <span>{t("commissions.staff.cashCollected")}</span>
          <strong>{figure(money(report?.totals.cashCollected ?? 0))}</strong>
        </article>
        <article className="card stat">
          <span>{t("commissions.staff.agents")}</span>
          <strong>{figure((report?.totals.agents ?? 0).toLocaleString(locale))}</strong>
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
