"use client";

import { parseSales } from "@/lib/dashboard";
import { translateEnumLabel, type MessageKey } from "@/lib/i18n/translate";
import { sectionHref } from "@/lib/nav-path";
import type { PeriodPreset } from "@/lib/periods";
import { BarList } from "../../chart/bar-list";
import { useLocale } from "../../misc/locale";
import {
  AttentionList,
  CappedNote,
  DashSection,
  Kpi,
  MiniTable,
  NowHeading,
  TabPlaceholder,
  useDashboardFormat,
  useDashboardReport,
} from "./dashboard-parts";

type TabProps = { preset: PeriodPreset; pathPrefix: string; onForbidden?: () => void };

const AGING_KEYS: Record<string, MessageKey> = {
  current: "dashboard.sales.aging.current",
  upTo7: "dashboard.sales.aging.upTo7",
  "8to30": "dashboard.sales.aging.8to30",
  "31to60": "dashboard.sales.aging.31to60",
  "61to90": "dashboard.sales.aging.61to90",
  over90: "dashboard.sales.aging.over90",
};

/** Bikes sold on credit: what was booked and collected, and the portfolio at risk now. */
export function SalesTab({ preset, pathPrefix, onForbidden }: TabProps) {
  const { t, locale } = useLocale();
  const { report, previous, error, refreshing } = useDashboardReport("sales", preset, parseSales, onForbidden);
  const f = useDashboardFormat(report?.currency);
  if (!report) {
    return <TabPlaceholder error={error} />;
  }

  const { booked, collections, live, thresholds } = report;
  const percent = (value: number | null) => f.maybe(value, (v) => f.percent(v));
  const salesHref = sectionHref(pathPrefix, "sales");

  return (
    <div className={`dash-tab${refreshing ? " dash-tab--refreshing" : ""}`}>
      {error ? <p className="resource-error" role="alert">{error}</p> : null}

      <section className="stats dash-kpis" aria-label={t("dashboard.sales.kpis")}>
        <Kpi
          hero
          label={t("dashboard.sales.booked")}
          value={f.count(booked.count)}
          note={t("dashboard.sales.bookedNote", {
            value: f.money(booked.value),
            discount: percent(booked.discountRate),
          })}
          comparison={{ preset, current: booked.count, previous: previous?.booked.count, format: f.count }}
          href={salesHref}
        />
        <Kpi
          label={t("dashboard.sales.collected")}
          value={f.money(collections.net)}
          note={t("dashboard.sales.collectedNote", { payments: f.count(collections.payments), refunded: f.money(collections.refunded) })}
          comparison={{ preset, current: collections.net, previous: previous?.collections.net, format: f.money }}
        />
        <Kpi
          label={t("dashboard.sales.handedOver")}
          value={f.count(report.handedOver)}
          note={t("dashboard.sales.handoverNote", {
            days: f.maybe(report.medianDaysToHandover, (v) => f.decimal(v)),
          })}
        />
        <Kpi
          label={t("dashboard.sales.paidOff")}
          value={f.count(report.paidOff)}
          note={t("dashboard.sales.cancelledNote", { count: f.count(report.cancelled) })}
        />
      </section>

      <div className="dash-grid">
        <DashSection title={t("dashboard.sales.plans")} caption={t("dashboard.sales.plansNote")}>
          <BarList
            label={t("dashboard.sales.plans")}
            items={[
              ...booked.plans.map((row) => ({
                key: `plan-${row.plan}`,
                label: translateEnumLabel(locale, row.plan),
                value: row.sales,
                display: f.count(row.sales),
              })),
            ]}
          />
          <BarList
            label={t("dashboard.sales.frequencies")}
            items={booked.frequencies.map((row) => ({
              key: `frequency-${row.frequency}`,
              label: t("dashboard.sales.frequency", { frequency: translateEnumLabel(locale, row.frequency) }),
              value: row.sales,
              display: f.count(row.sales),
            }))}
          />
        </DashSection>
        <DashSection title={t("dashboard.sales.byMethod")}>
          {collections.byMethod.length > 0 ? (
            <BarList
              label={t("dashboard.sales.byMethod")}
              items={collections.byMethod.map((row) => ({
                key: row.method,
                label: translateEnumLabel(locale, row.method),
                note: t("dashboard.finance.payments", { count: f.count(row.payments) }),
                value: row.net,
                display: f.money(row.net),
              }))}
            />
          ) : (
            <p className="dash-caption">{t("dashboard.sales.noCollections")}</p>
          )}
        </DashSection>
      </div>

      {live ? (
        <>
          <NowHeading generatedAt={report.generatedAt} format={f} />
          <section className="stats dash-kpis" aria-label={t("dashboard.sales.portfolio")}>
            <Kpi
              label={t("dashboard.sales.outstanding")}
              value={f.money(live.portfolio.outstanding)}
              note={t("dashboard.sales.outstandingNote", {
                sales: f.count(live.portfolio.sales),
                overdue: f.money(live.portfolio.overdue),
              })}
            />
            <Kpi label={t("dashboard.sales.par", { days: 1 })} value={percent(live.portfolio.par.par1)} note={t("dashboard.sales.parNote", { days: 1 })} />
            <Kpi label={t("dashboard.sales.par", { days: 7 })} value={percent(live.portfolio.par.par7)} note={t("dashboard.sales.parNote", { days: 7 })} />
            <Kpi label={t("dashboard.sales.par", { days: 30 })} value={percent(live.portfolio.par.par30)} note={t("dashboard.sales.parNote", { days: 30 })} />
            <Kpi
              label={t("dashboard.sales.collectionRate")}
              value={percent(live.portfolio.collectionRate)}
              note={t("dashboard.sales.collectionRateNote")}
            />
            <Kpi
              label={t("dashboard.sales.expected", { days: thresholds.expectedCollectionDays })}
              value={f.money(live.portfolio.expectedNext)}
            />
          </section>

          <div className="dash-grid">
            <DashSection title={t("dashboard.sales.aging")} caption={t("dashboard.sales.agingNote")}>
              <BarList
                label={t("dashboard.sales.aging")}
                items={live.portfolio.aging.map((row) => ({
                  key: row.bucket,
                  label: AGING_KEYS[row.bucket] ? t(AGING_KEYS[row.bucket]) : row.bucket,
                  note: t("dashboard.sales.agingSales", { count: f.count(row.sales) }),
                  value: row.balance,
                  display: f.money(row.balance),
                }))}
              />
            </DashSection>
            <DashSection title={t("dashboard.sales.pipeline")}>
              <MiniTable
                caption={t("dashboard.sales.pipeline")}
                rows={[
                  {
                    key: "reserved",
                    label: t("dashboard.sales.reserved"),
                    count: live.pipeline.reserved,
                    note: t("dashboard.sales.reservedAge", {
                      median: f.maybe(live.pipeline.reservedMedianAgeDays, (v) => f.decimal(v)),
                      oldest: f.maybe(live.pipeline.reservedOldestAgeDays, f.count),
                    }),
                  },
                  { key: "delivered", label: t("dashboard.sales.delivered"), count: live.pipeline.delivered, note: "" },
                  { key: "paidOff", label: t("dashboard.sales.paidOffNow"), count: live.pipeline.paidOff, note: "" },
                  {
                    key: "stock",
                    label: t("dashboard.sales.bikesInStock"),
                    count: live.stock.bikesInStock,
                    note: t("dashboard.sales.stockNote", { held: f.count(live.stock.heldBySales), free: f.count(live.stock.free) }),
                  },
                ]}
                rowKey={(row) => row.key}
                columns={[
                  { key: "label", header: t("dashboard.col.stage"), render: (row) => row.label },
                  { key: "count", header: t("dashboard.col.count"), align: "right", render: (row) => f.count(row.count) },
                  { key: "note", header: "", render: (row) => <span className="muted">{row.note}</span> },
                ]}
              />
            </DashSection>
          </div>

          <AttentionList
            title={t("dashboard.needsAttention")}
            allClear={t("dashboard.allClear")}
            entries={[
              {
                key: "notRiding",
                count: live.notRiding.count,
                label: t("dashboard.sales.notRiding", { days: thresholds.idleBikeDays }),
                href: salesHref,
                detail: (
                  <>
                    <MiniTable
                      caption={t("dashboard.sales.notRiding", { days: thresholds.idleBikeDays })}
                      rows={live.notRiding.items}
                      rowKey={(row) => row.saleId}
                      columns={[
                        { key: "sale", header: t("dashboard.col.sale"), render: (row) => row.saleNumber },
                        { key: "buyer", header: t("dashboard.col.buyer"), render: (row) => row.ownerName },
                        { key: "phone", header: t("dashboard.col.phone"), render: (row) => row.ownerPhone ?? "—" },
                        { key: "bike", header: t("dashboard.col.bike"), render: (row) => row.plateNumber ?? `#${row.bikeId}` },
                        { key: "last", header: t("dashboard.col.lastSwap"), render: (row) => f.dateTime(row.lastSwapAt) },
                        {
                          key: "overdue",
                          header: t("dashboard.col.overdue"),
                          align: "right",
                          render: (row) =>
                            row.overdueAmount > 0
                              ? t("dashboard.sales.overdueFor", { amount: f.money(row.overdueAmount), days: f.count(row.daysOverdue) })
                              : "—",
                        },
                      ]}
                    />
                    <CappedNote shown={live.notRiding.items.length} total={live.notRiding.count} />
                  </>
                ),
              },
            ]}
          />
        </>
      ) : null}
    </div>
  );
}
