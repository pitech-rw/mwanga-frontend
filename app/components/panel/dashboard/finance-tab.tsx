"use client";

import { parseFinance } from "@/lib/dashboard";
import { translateEnumLabel } from "@/lib/i18n/translate";
import { companyAccountTransactionsHref, sectionHref } from "@/lib/nav-path";
import type { PeriodPreset } from "@/lib/periods";
import Link from "next/link";
import { BarList } from "../../chart/bar-list";
import { TrendChart } from "../../chart/trend-chart";
import { useLocale } from "../../misc/locale";
import {
  AttentionList,
  DashSection,
  Kpi,
  MiniTable,
  NowHeading,
  TabPlaceholder,
  useDashboardFormat,
  useDashboardReport,
} from "./dashboard-parts";

type TabProps = { preset: PeriodPreset; pathPrefix: string; onForbidden?: () => void };

/** Money in (swap fees, top-ups, bike sales), what it costs, the cash agents hold, and whether the books agree. */
export function FinanceTab({ preset, pathPrefix, onForbidden }: TabProps) {
  const { t, locale } = useLocale();
  const { report, previous, error, refreshing } = useDashboardReport("finance", preset, parseFinance, onForbidden);
  const f = useDashboardFormat(report?.currency);
  if (!report) {
    return <TabPlaceholder error={error} />;
  }

  const { revenue, topUps, agents, bikeSales, live, thresholds } = report;
  const prev = previous;

  return (
    <div className={`dash-tab${refreshing ? " dash-tab--refreshing" : ""}`}>
      {error ? <p className="resource-error" role="alert">{error}</p> : null}

      <section className="stats dash-kpis" aria-label={t("dashboard.finance.kpis")}>
        <Kpi
          hero
          label={t("dashboard.finance.netRevenue")}
          value={f.money(revenue.net)}
          note={t("dashboard.finance.netRevenueNote", { perDay: f.money(revenue.perDay), vat: f.money(revenue.netVat) })}
          comparison={{ preset, current: revenue.net, previous: prev?.revenue.net, format: f.money }}
          href={sectionHref(pathPrefix, "revenue")}
        />
        <Kpi
          label={t("dashboard.finance.perRider")}
          value={f.maybe(revenue.perActiveRider, f.money)}
          note={t("dashboard.finance.perRiderNote", { riders: f.count(revenue.activeRiders) })}
          comparison={
            revenue.perActiveRider != null
              ? { preset, current: revenue.perActiveRider, previous: prev?.revenue.perActiveRider, format: f.money }
              : undefined
          }
        />
        <Kpi
          label={t("dashboard.finance.refunds")}
          value={f.money(revenue.refunded)}
          note={t("dashboard.finance.refundsNote", {
            count: f.count(revenue.refunds),
            rate: f.maybe(revenue.refundRate, (v) => f.percent(v)),
          })}
        />
        <Kpi
          label={t("dashboard.finance.cashCollected")}
          value={f.money(topUps.cashCollected)}
          note={t("dashboard.finance.cashCollectedNote", {
            count: f.count(topUps.count),
            credit: f.money(topUps.walletCredit),
            promo: f.money(topUps.promo),
          })}
          comparison={{ preset, current: topUps.cashCollected, previous: prev?.topUps.cashCollected, format: f.money }}
        />
        <Kpi
          label={t("dashboard.finance.commission")}
          value={f.money(topUps.commission)}
          note={t("dashboard.finance.commissionNote", {
            share: f.maybe(topUps.commissionShareOfCash, (v) => f.percent(v)),
          })}
          href={sectionHref(pathPrefix, "commissions")}
        />
        <Kpi
          label={t("dashboard.finance.bikeSales")}
          value={f.money(bikeSales.net)}
          note={t("dashboard.finance.bikeSalesNote", { payments: f.count(bikeSales.payments), refunded: f.money(bikeSales.refunded) })}
          comparison={{ preset, current: bikeSales.net, previous: prev?.bikeSales.net, format: f.money }}
        />
      </section>

      <TrendChart
        title={t("dashboard.finance.dailyChart")}
        description={t("dashboard.finance.dailyChartNote")}
        points={report.daily.map((day) => ({
          key: day.date,
          axisLabel: f.dayShort(day.date),
          label: f.dayLong(day.date),
          value: day.netRevenue,
        }))}
        formatValue={f.money}
        formatTick={f.moneyTick}
        keyHeader={t("dashboard.col.date")}
        valueHeader={t("dashboard.col.netRevenue")}
        refreshing={refreshing}
        emptyText={t("dashboard.finance.noRevenue")}
      />

      <div className="dash-grid">
        <DashSection
          title={t("dashboard.finance.agents")}
          caption={t("dashboard.finance.agentsNote", {
            active: f.count(agents.active),
            total: f.count(agents.total),
            withTopUps: f.count(agents.withTopUps),
            rate: f.maybe(agents.activeRate, (v) => f.percent(v, 0)),
            pace: f.maybe(agents.topUpsPerActiveAgentPerDay, (v) => f.decimal(v)),
          })}
        >
          {agents.top.length > 0 ? (
            <MiniTable
              caption={t("dashboard.finance.topAgents")}
              rows={agents.top.slice(0, 10)}
              rowKey={(row) => row.agentId}
              columns={[
                { key: "name", header: t("dashboard.col.agent"), render: (row) => row.name },
                { key: "topUps", header: t("dashboard.col.topUps"), align: "right", render: (row) => f.count(row.topUps) },
                { key: "cash", header: t("dashboard.col.cash"), align: "right", render: (row) => f.money(row.cashCollected) },
                { key: "float", header: t("dashboard.col.float"), align: "right", render: (row) => f.money(row.floatOnHand) },
              ]}
            />
          ) : (
            <p className="dash-caption">{t("dashboard.finance.noTopUps")}</p>
          )}
        </DashSection>
        <DashSection title={t("dashboard.finance.bikeSalesByMethod")}>
          {bikeSales.byMethod.length > 0 ? (
            <BarList
              label={t("dashboard.finance.bikeSalesByMethod")}
              items={bikeSales.byMethod.map((row) => ({
                key: row.method,
                label: translateEnumLabel(locale, row.method),
                note: t("dashboard.finance.payments", { count: f.count(row.payments) }),
                value: row.net,
                display: f.money(row.net),
              }))}
            />
          ) : (
            <p className="dash-caption">{t("dashboard.finance.noBikeSales")}</p>
          )}
        </DashSection>
      </div>

      {live ? (
        <>
          <NowHeading generatedAt={report.generatedAt} format={f} />
          <section className="stats dash-kpis" aria-label={t("dashboard.finance.balances")}>
            <Kpi
              label={t("dashboard.finance.customerPrepaid")}
              value={f.money(live.balances.customerPrepaid)}
              note={t("dashboard.finance.customerPrepaidNote", {
                days: f.maybe(live.prepaidDaysOfCover, (v) => f.decimal(v)),
              })}
              href={sectionHref(pathPrefix, "wallets")}
            />
            <Kpi label={t("dashboard.finance.agentFloat")} value={f.money(live.balances.agentFloat)} href={sectionHref(pathPrefix, "agents")} />
            <Kpi
              label={t("dashboard.finance.ledger")}
              value={live.ledger.healthy ? t("dashboard.finance.ledgerBalanced") : t("dashboard.finance.ledgerUnbalanced")}
              note={t("dashboard.finance.ledgerNote", {
                accounts: f.count(live.ledger.accountsWithDrift),
                drift: f.money(live.ledger.drift),
              })}
            />
          </section>

          {live.balances.companyAccounts.length > 0 ? (
            <DashSection title={t("dashboard.finance.companyAccounts")} caption={t("dashboard.finance.companyAccountsNote")}>
              <MiniTable
                caption={t("dashboard.finance.companyAccounts")}
                rows={live.balances.companyAccounts}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: "name",
                    header: t("dashboard.col.account"),
                    render: (row) => <Link href={companyAccountTransactionsHref(pathPrefix, row.id)}>{row.name}</Link>,
                  },
                  { key: "balance", header: t("dashboard.col.balance"), align: "right", render: (row) => f.money(row.balance) },
                ]}
              />
            </DashSection>
          ) : null}
        </>
      ) : null}

      <AttentionList
        title={t("dashboard.needsAttention")}
        allClear={t("dashboard.allClear")}
        entries={[
          {
            key: "unbalanced",
            tone: "danger",
            count: live?.ledger.unbalancedTransactions ?? 0,
            label: t("dashboard.finance.unbalanced"),
          },
          {
            key: "swapFee",
            tone: "danger",
            count: live?.ledger.swapFeeMismatches ?? 0,
            label: t("dashboard.finance.swapFeeMismatches"),
            href: sectionHref(pathPrefix, "revenue"),
          },
          {
            key: "receipts",
            tone: "danger",
            count: agents.receiptMismatches.length,
            label: t("dashboard.finance.receiptMismatches"),
            detail: (
              <MiniTable
                caption={t("dashboard.finance.receiptMismatches")}
                rows={agents.receiptMismatches}
                rowKey={(row) => row.agentId}
                columns={[
                  { key: "name", header: t("dashboard.col.agent"), render: (row) => row.name },
                  { key: "receipts", header: t("dashboard.col.receiptCash"), align: "right", render: (row) => f.money(row.receiptCash) },
                  { key: "ledger", header: t("dashboard.col.ledgerCash"), align: "right", render: (row) => f.money(row.ledgerCash) },
                ]}
              />
            ),
          },
          {
            key: "lowFloat",
            count: live?.lowFloatAgents.length ?? 0,
            label: t("dashboard.finance.lowFloat", { days: thresholds.agentFloatLookbackDays }),
            detail: live ? (
              <MiniTable
                caption={t("dashboard.finance.lowFloat", { days: thresholds.agentFloatLookbackDays })}
                rows={live.lowFloatAgents}
                rowKey={(row) => row.agentId}
                columns={[
                  { key: "name", header: t("dashboard.col.agent"), render: (row) => row.name },
                  { key: "phone", header: t("dashboard.col.phone"), render: (row) => row.phone ?? "—" },
                  { key: "float", header: t("dashboard.col.float"), align: "right", render: (row) => f.money(row.floatOnHand) },
                  { key: "daily", header: t("dashboard.col.dailyCash"), align: "right", render: (row) => f.money(row.avgDailyCash) },
                ]}
              />
            ) : undefined,
          },
        ]}
      />
    </div>
  );
}
