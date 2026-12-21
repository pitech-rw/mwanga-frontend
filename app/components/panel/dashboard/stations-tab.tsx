"use client";

import Link from "next/link";
import { useMemo } from "react";
import { parseStations, type StationRow } from "@/lib/dashboard";
import { translateEnumLabel, type MessageKey } from "@/lib/i18n/translate";
import { sectionHref, stationDetailHref } from "@/lib/nav-path";
import type { PeriodPreset } from "@/lib/periods";
import { BarList } from "../../chart/bar-list";
import { useLocale } from "../../misc/locale";
import { DataTable, type Column } from "../../table/data-table";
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
  type DashboardFormat,
} from "./dashboard-parts";

type TabProps = { preset: PeriodPreset; pathPrefix: string; onForbidden?: () => void };

const SOH_KEYS: Record<string, MessageKey> = {
  "90plus": "dashboard.stations.soh.90plus",
  "80to89": "dashboard.stations.soh.80to89",
  "70to79": "dashboard.stations.soh.70to79",
  under70: "dashboard.stations.soh.under70",
};

const CYCLE_KEYS: Record<string, MessageKey> = {
  "0to99": "dashboard.stations.cycles.0to99",
  "100to249": "dashboard.stations.cycles.100to249",
  "250to499": "dashboard.stations.cycles.250to499",
  "500to999": "dashboard.stations.cycles.500to999",
  "1000plus": "dashboard.stations.cycles.1000plus",
};

const LOCATIONS = ["station", "bike", "warehouse"] as const;

function useStationColumns(f: DashboardFormat, pathPrefix: string, money: boolean, live: boolean): Column<StationRow>[] {
  const { t } = useLocale();
  return useMemo(() => {
    const minutes = (value: number | null) => f.maybe(value, (v) => f.decimal(v));
    const columns: Column<StationRow>[] = [
      {
        key: "name",
        header: t("dashboard.col.station"),
        sortable: true,
        sortValue: (row) => row.name,
        searchValue: (row) => `${row.name} ${row.code}`,
        render: (row) => <Link href={stationDetailHref(pathPrefix, row.stationId)}>{row.name}</Link>,
      },
      {
        key: "completed",
        header: t("dashboard.col.swaps"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.completed,
        render: (row) => f.count(row.completed),
      },
      {
        key: "perDay",
        header: t("dashboard.col.perDay"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.perDay,
        render: (row) => f.decimal(row.perDay),
      },
      {
        key: "share",
        header: t("dashboard.col.share"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.share ?? -1,
        render: (row) => f.maybe(row.share, (v) => f.percent(v)),
      },
      {
        key: "completion",
        header: t("dashboard.col.completion"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.completionRate ?? -1,
        render: (row) => f.maybe(row.completionRate, (v) => f.percent(v)),
      },
      {
        key: "minutes",
        header: t("dashboard.col.minutesP50P90"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.p90Minutes ?? -1,
        render: (row) => `${minutes(row.p50Minutes)} / ${minutes(row.p90Minutes)}`,
      },
      {
        key: "swappers",
        header: t("dashboard.col.swappers"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.swappers,
        render: (row) => f.count(row.swappers),
      },
      {
        key: "perSwapper",
        header: t("dashboard.col.perSwapperPerDay"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.swapsPerSwapperPerDay ?? -1,
        render: (row) => f.maybe(row.swapsPerSwapperPerDay, (v) => f.decimal(v)),
      },
      {
        key: "soc",
        header: t("dashboard.col.socInOut"),
        align: "right",
        render: (row) =>
          `${f.maybe(row.avgIncomingSoc, (v) => f.decimal(v, 0))} → ${f.maybe(row.avgOutgoingSoc, (v) => f.decimal(v, 0))}`,
      },
      {
        key: "refunds",
        header: t("dashboard.col.refunds"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.refunds,
        render: (row) => f.count(row.refunds),
      },
    ];
    if (live) {
      columns.push(
        {
          key: "ready",
          header: t("dashboard.col.readyNow"),
          align: "right",
          sortable: true,
          sortValue: (row) => row.stock?.ready ?? -1,
          render: (row) => (row.stock ? f.count(row.stock.ready) : "—"),
        },
        {
          key: "charging",
          header: t("dashboard.col.chargingNow"),
          align: "right",
          sortable: true,
          sortValue: (row) => row.stock?.charging ?? -1,
          render: (row) =>
            row.stock
              ? row.stock.staleCharging > 0
                ? t("dashboard.stations.chargingStale", {
                    charging: f.count(row.stock.charging),
                    stale: f.count(row.stock.staleCharging),
                  })
                : f.count(row.stock.charging)
              : "—",
        },
      );
    }
    if (money) {
      columns.push({
        key: "revenue",
        header: t("dashboard.col.netRevenue"),
        align: "right",
        sortable: true,
        sortValue: (row) => row.netRevenue ?? 0,
        render: (row) => f.maybe(row.netRevenue, f.money),
      });
    }
    return columns;
  }, [f, live, money, pathPrefix, t]);
}

/** Supply: throughput and service per station, and the health of the pack fleet. */
export function StationsTab({ preset, pathPrefix, onForbidden }: TabProps) {
  const { t, locale } = useLocale();
  const { report, previous, error, refreshing } = useDashboardReport("stations", preset, parseStations, onForbidden);
  const f = useDashboardFormat(report?.currency);
  const money = report?.stations.some((row) => row.netRevenue != null) ?? false;
  const columns = useStationColumns(f, pathPrefix, money, report?.fleet != null);
  if (!report) {
    return <TabPlaceholder error={error} />;
  }

  const { totals, incidents, fleet, thresholds } = report;
  const label = (map: Record<string, MessageKey>, key: string) => (map[key] ? t(map[key]) : key);
  const statuses = [...new Set(fleet?.byStatusAndLocation.map((row) => row.status) ?? [])];
  const packsAt = (status: string, location: string) =>
    fleet?.byStatusAndLocation
      .filter((row) => row.status === status && (location === "other" ? !(LOCATIONS as readonly string[]).includes(row.location) : row.location === location))
      .reduce((sum, row) => sum + row.packs, 0) ?? 0;

  return (
    <div className={`dash-tab${refreshing ? " dash-tab--refreshing" : ""}`}>
      {error ? <p className="resource-error" role="alert">{error}</p> : null}

      <section className="stats dash-kpis" aria-label={t("dashboard.stations.kpis")}>
        <Kpi
          hero
          label={t("dashboard.stations.perStationPerDay")}
          value={f.maybe(totals.perStationPerDay, (v) => f.decimal(v))}
          note={t("dashboard.stations.perStationNote", {
            active: f.count(totals.activeStations),
            total: f.count(totals.stations),
          })}
          comparison={
            totals.perStationPerDay != null
              ? { preset, current: totals.perStationPerDay, previous: previous?.totals.perStationPerDay, format: (v) => f.decimal(v) }
              : undefined
          }
          href={sectionHref(pathPrefix, "stations")}
        />
        <Kpi
          label={t("dashboard.stations.incidentRate")}
          value={f.maybe(incidents.per1000Swaps, (v) => f.decimal(v, 2))}
          note={t("dashboard.stations.incidentNote", {
            reported: f.count(incidents.reported),
            damaged: f.count(incidents.damaged),
            dismissed: f.count(incidents.dismissed),
          })}
          href={sectionHref(pathPrefix, "incidents")}
        />
        <Kpi
          label={t("dashboard.stations.timeToDecision")}
          value={f.maybe(incidents.medianHoursToDecision, (v) => t("dashboard.unit.hours", { value: f.decimal(v) }))}
          note={t("dashboard.stations.timeToDecisionNote")}
        />
        {fleet ? (
          <>
            <Kpi
              label={t("dashboard.stations.turns")}
              value={f.maybe(fleet.turnsPerDay, (v) => f.decimal(v, 2))}
              note={t("dashboard.stations.turnsNote", { packs: f.count(fleet.inCirculation) })}
            />
            <Kpi
              label={t("dashboard.stations.packsPerBike")}
              value={f.maybe(fleet.packsPerActiveBike, (v) => f.decimal(v, 2))}
              note={t("dashboard.stations.packsPerBikeNote", { bikes: f.count(fleet.activeBikes) })}
            />
          </>
        ) : null}
      </section>

      <article className="card panel">
        <div className="panel-head">
          <h3>{t("dashboard.stations.table")}</h3>
        </div>
        <DataTable
          className="data-table-panel"
          columns={columns}
          rows={report.stations}
          rowKey={(row) => row.stationId}
          empty={t("dashboard.stations.empty")}
          defaultSortKey="completed"
          defaultSortDirection="desc"
          defaultPageSize={25}
        />
      </article>

      {incidents.byModel.length > 0 ? (
        <DashSection title={t("dashboard.stations.byModel")} caption={t("dashboard.stations.byModelNote")}>
          <MiniTable
            caption={t("dashboard.stations.byModel")}
            rows={incidents.byModel}
            rowKey={(row) => `${row.manufacturer}/${row.model}`}
            columns={[
              {
                key: "model",
                header: t("dashboard.col.packModel"),
                render: (row) => [row.manufacturer, row.model].filter(Boolean).join(" ") || t("dashboard.unknownModel"),
              },
              { key: "swaps", header: t("dashboard.col.swaps"), align: "right", render: (row) => f.count(row.swaps) },
              { key: "incidents", header: t("dashboard.col.incidents"), align: "right", render: (row) => f.count(row.incidents) },
              {
                key: "rate",
                header: t("dashboard.col.per1000"),
                align: "right",
                render: (row) => f.maybe(row.per1000Swaps, (v) => f.decimal(v, 2)),
              },
            ]}
          />
        </DashSection>
      ) : null}

      {fleet ? (
        <>
          <NowHeading generatedAt={report.generatedAt} format={f} />
          <div className="dash-grid">
            <DashSection
              title={t("dashboard.stations.soh")}
              caption={t("dashboard.stations.sohNote", { average: f.maybe(fleet.soh.average, (v) => f.decimal(v)) })}
            >
              <BarList
                label={t("dashboard.stations.soh")}
                items={fleet.soh.buckets.map((row) => ({
                  key: row.bucket,
                  label: label(SOH_KEYS, row.bucket),
                  value: row.packs,
                  display: f.count(row.packs),
                }))}
              />
            </DashSection>
            <DashSection
              title={t("dashboard.stations.cycles")}
              caption={t("dashboard.stations.cyclesNote", {
                p50: f.maybe(fleet.cycles.p50, f.count),
                p90: f.maybe(fleet.cycles.p90, f.count),
                max: f.maybe(fleet.cycles.max, f.count),
              })}
            >
              <BarList
                label={t("dashboard.stations.cycles")}
                items={fleet.cycles.buckets.map((row) => ({
                  key: row.bucket,
                  label: label(CYCLE_KEYS, row.bucket),
                  value: row.packs,
                  display: f.count(row.packs),
                }))}
              />
            </DashSection>
          </div>

          <DashSection
            title={t("dashboard.stations.fleet")}
            caption={t("dashboard.stations.fleetNote", { packs: f.count(fleet.packs) })}
          >
            <MiniTable
              caption={t("dashboard.stations.fleet")}
              rows={statuses}
              rowKey={(status) => status}
              columns={[
                { key: "status", header: t("dashboard.col.status"), render: (status) => translateEnumLabel(locale, status) },
                ...[...LOCATIONS, "other" as const].map((location) => ({
                  key: location,
                  header: location === "other" ? t("dashboard.col.elsewhere") : translateEnumLabel(locale, location),
                  align: "right" as const,
                  render: (status: string) => f.count(packsAt(status, location)),
                })),
              ]}
            />
          </DashSection>

          <AttentionList
            title={t("dashboard.needsAttention")}
            allClear={t("dashboard.allClear")}
            entries={[
              {
                key: "replace",
                count: fleet.replacementWatchlist.count,
                label: t("dashboard.stations.replace", { soh: thresholds.replacementSoh }),
                href: sectionHref(pathPrefix, "batteries"),
                detail: (
                  <>
                    <MiniTable
                      caption={t("dashboard.stations.replace", { soh: thresholds.replacementSoh })}
                      rows={fleet.replacementWatchlist.items}
                      rowKey={(row) => row.batteryId}
                      columns={[
                        { key: "serial", header: t("dashboard.col.pack"), render: (row) => row.serialNumber },
                        { key: "soh", header: t("dashboard.col.soh"), align: "right", render: (row) => f.maybe(row.soh, (v) => `${f.decimal(v)}%`) },
                        { key: "cycles", header: t("dashboard.col.cycles"), align: "right", render: (row) => f.maybe(row.cycleCount, f.count) },
                        {
                          key: "where",
                          header: t("dashboard.col.where"),
                          render: (row) => row.stationName ?? row.bikePlate ?? translateEnumLabel(locale, row.location),
                        },
                      ]}
                    />
                    <CappedNote shown={fleet.replacementWatchlist.items.length} total={fleet.replacementWatchlist.count} />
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
