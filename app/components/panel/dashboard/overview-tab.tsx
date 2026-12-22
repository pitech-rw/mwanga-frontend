"use client";

import Link from "next/link";
import { parseOverview } from "@/lib/dashboard";
import { translateEnum } from "@/lib/i18n/translate";
import { sectionHref, stationDetailHref } from "@/lib/nav-path";
import type { PeriodPreset } from "@/lib/periods";
import { TrendChart } from "../../chart/trend-chart";
import { useLocale } from "../../misc/locale";
import {
  AttentionList,
  Kpi,
  MiniTable,
  NowHeading,
  TabPlaceholder,
  useDashboardFormat,
  useDashboardReport,
} from "./dashboard-parts";

type TabProps = { preset: PeriodPreset; pathPrefix: string; onForbidden?: () => void };

/** The North Star (completed swaps per day), its inputs, and what needs a look now. */
export function OverviewTab({ preset, pathPrefix, onForbidden }: TabProps) {
  const { t, locale } = useLocale();
  const { report, previous, error, refreshing } = useDashboardReport("overview", preset, parseOverview, onForbidden);
  const f = useDashboardFormat(report?.currency);
  if (!report) {
    return <TabPlaceholder error={error} />;
  }

  const { swaps, revenue, live, thresholds } = report;
  const prev = previous?.swaps;
  const outOfService = live?.packs.outOfService.reduce((sum, row) => sum + row.packs, 0) ?? 0;

  return (
    <div className={`dash-tab${refreshing ? " dash-tab--refreshing" : ""}`}>
      {error ? <p className="resource-error" role="alert">{error}</p> : null}

      <section className="stats dash-kpis" aria-label={t("dashboard.overview.kpis")}>
        <Kpi
          hero
          label={t("dashboard.overview.swapsPerDay")}
          value={f.decimal(swaps.perDay)}
          note={t("dashboard.overview.swapsPerDayNote", { count: f.count(swaps.completed) })}
          comparison={{ preset, current: swaps.perDay, previous: prev?.perDay, format: (v) => f.decimal(v) }}
          href={sectionHref(pathPrefix, "swaps")}
        />
        <Kpi
          label={t("dashboard.overview.activeRiders")}
          value={f.count(swaps.activeRiders)}
          note={t("dashboard.overview.perRiderPerDay", { value: f.maybe(swaps.perActiveRiderPerDay, (v) => f.decimal(v, 2)) })}
          comparison={{ preset, current: swaps.activeRiders, previous: prev?.activeRiders, format: f.count }}
        />
        <Kpi
          label={t("dashboard.overview.completionRate")}
          value={f.maybe(swaps.completionRate, (v) => f.percent(v))}
          note={t("dashboard.overview.completionNote", { failed: f.count(swaps.failed), cancelled: f.count(swaps.cancelled) })}
          comparison={
            swaps.completionRate != null
              ? { preset, current: swaps.completionRate, previous: prev?.completionRate, format: (v) => f.percent(v) }
              : undefined
          }
        />
        <Kpi
          label={t("dashboard.overview.chargeDelivered")}
          value={f.maybe(swaps.avgSocDelivered, (v) => t("dashboard.unit.socPoints", { value: f.decimal(v) }))}
          note={
            swaps.avgKwhDelivered != null && swaps.kwhCoverage
              ? t("dashboard.overview.kwhNote", { kwh: f.decimal(swaps.avgKwhDelivered, 2), coverage: f.percent(swaps.kwhCoverage, 0) })
              : t("dashboard.overview.kwhMissing")
          }
        />
        <Kpi
          label={t("dashboard.overview.timeToSwap")}
          value={f.maybe(swaps.medianMinutesToComplete, (v) => t("dashboard.unit.minutes", { value: f.decimal(v) }))}
          note={t("dashboard.overview.timeToSwapNote")}
        />
        {revenue ? (
          <Kpi
            label={t("dashboard.overview.netRevenue")}
            value={f.money(revenue.netRevenue)}
            note={t("dashboard.overview.perSwap", { value: f.maybe(revenue.perSwap, f.money) })}
            comparison={{ preset, current: revenue.netRevenue, previous: previous?.revenue?.netRevenue, format: f.money }}
            href={sectionHref(pathPrefix, "revenue")}
          />
        ) : null}
      </section>

      <div className="dash-grid">
        <TrendChart
          title={t("dashboard.overview.dailyChart")}
          description={t("dashboard.overview.dailyChartNote")}
          points={report.daily.map((day) => ({
            key: day.date,
            axisLabel: f.dayShort(day.date),
            label: f.dayLong(day.date),
            value: day.completed,
          }))}
          formatValue={f.count}
          formatTick={f.tick}
          keyHeader={t("dashboard.col.date")}
          valueHeader={t("dashboard.col.completedSwaps")}
          integer
          refreshing={refreshing}
          emptyText={t("dashboard.noSwaps")}
        />
        <TrendChart
          title={t("dashboard.overview.hourlyChart")}
          description={t("dashboard.overview.hourlyChartNote")}
          points={report.hourly.map((hour) => ({
            key: String(hour.hour),
            axisLabel: String(hour.hour).padStart(2, "0"),
            label: `${String(hour.hour).padStart(2, "0")}:00–${String((hour.hour + 1) % 24).padStart(2, "0")}:00`,
            value: hour.completed,
          }))}
          formatValue={f.count}
          formatTick={f.tick}
          keyHeader={t("dashboard.col.hour")}
          valueHeader={t("dashboard.col.completedSwaps")}
          integer
          refreshing={refreshing}
          emptyText={t("dashboard.noSwaps")}
        />
      </div>

      {live ? (
        <>
          <NowHeading generatedAt={report.generatedAt} format={f} />
          <section className="stats dash-kpis" aria-label={t("dashboard.overview.packsNow")}>
            <Kpi
              label={t("dashboard.overview.readyPacks")}
              value={f.count(live.packs.ready)}
              note={t("dashboard.overview.readyPacksNote")}
            />
            <Kpi
              label={t("dashboard.overview.readiness")}
              value={f.maybe(live.packs.readiness, (v) => f.percent(v, 0))}
              note={t("dashboard.overview.readinessNote", { charging: f.count(live.packs.charging) })}
            />
            <Kpi
              label={t("dashboard.overview.openSwaps")}
              value={f.count(live.openSwaps.open)}
              note={t("dashboard.overview.openSwapsNote")}
            />
            <Kpi
              label={t("dashboard.overview.openIncidents")}
              value={f.count(live.openIncidents.open)}
              note={
                live.openIncidents.oldestAt
                  ? t("dashboard.overview.oldestSince", { date: f.dateTime(live.openIncidents.oldestAt) })
                  : undefined
              }
              href={sectionHref(pathPrefix, "incidents")}
            />
          </section>

          <AttentionList
            title={t("dashboard.needsAttention")}
            allClear={t("dashboard.allClear")}
            entries={[
              {
                key: "lowStock",
                count: live.lowStockStations.length,
                label: t("dashboard.overview.lowStock", { packs: thresholds.lowStockReadyPacks }),
                detail: (
                  <MiniTable
                    caption={t("dashboard.overview.lowStock", { packs: thresholds.lowStockReadyPacks })}
                    rows={live.lowStockStations}
                    rowKey={(row) => row.stationId}
                    columns={[
                      {
                        key: "station",
                        header: t("dashboard.col.station"),
                        render: (row) => <Link href={stationDetailHref(pathPrefix, row.stationId)}>{row.name}</Link>,
                      },
                      { key: "ready", header: t("dashboard.col.ready"), align: "right", render: (row) => f.count(row.ready) },
                      { key: "charging", header: t("dashboard.col.charging"), align: "right", render: (row) => f.count(row.charging) },
                    ]}
                  />
                ),
              },
              {
                key: "staleCharging",
                count: live.packs.staleCharging,
                label: t("dashboard.overview.staleCharging", { hours: thresholds.staleChargingHours }),
                detail: (
                  <MiniTable
                    caption={t("dashboard.overview.staleCharging", { hours: thresholds.staleChargingHours })}
                    rows={live.staleChargingStations}
                    rowKey={(row) => row.stationId}
                    columns={[
                      {
                        key: "station",
                        header: t("dashboard.col.station"),
                        render: (row) => <Link href={stationDetailHref(pathPrefix, row.stationId)}>{row.name}</Link>,
                      },
                      { key: "packs", header: t("dashboard.col.packs"), align: "right", render: (row) => f.count(row.staleCharging) },
                    ]}
                  />
                ),
              },
              {
                key: "staleSwaps",
                count: live.openSwaps.stale,
                label: t("dashboard.overview.staleSwaps", { minutes: thresholds.staleOpenSwapMinutes }),
                href: sectionHref(pathPrefix, "swaps"),
                detail: (
                  <MiniTable
                    caption={t("dashboard.overview.staleSwaps", { minutes: thresholds.staleOpenSwapMinutes })}
                    rows={live.openSwaps.staleSwaps}
                    rowKey={(row) => row.swapId}
                    columns={[
                      { key: "swap", header: t("dashboard.col.swap"), render: (row) => `#${row.swapId}` },
                      {
                        key: "station",
                        header: t("dashboard.col.station"),
                        render: (row) => <Link href={stationDetailHref(pathPrefix, row.stationId)}>{row.stationName}</Link>,
                      },
                      { key: "opened", header: t("dashboard.col.opened"), render: (row) => f.dateTime(row.openedAt) },
                      {
                        key: "minutes",
                        header: t("dashboard.col.minutesOpen"),
                        align: "right",
                        render: (row) => f.count(row.minutesOpen),
                      },
                    ]}
                  />
                ),
              },
              {
                key: "outOfService",
                count: outOfService,
                label: t("dashboard.overview.outOfService", {
                  detail: live.packs.outOfService
                    .filter((row) => row.packs > 0)
                    .map((row) => `${f.count(row.packs)} ${translateEnum(locale, row.status)}`)
                    .join(", "),
                }),
                href: sectionHref(pathPrefix, "batteries"),
              },
            ]}
          />
        </>
      ) : null}
    </div>
  );
}
