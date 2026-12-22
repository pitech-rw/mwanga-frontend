"use client";

import { parseRiders } from "@/lib/dashboard";
import type { MessageKey } from "@/lib/i18n/translate";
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

const FREQUENCY_KEYS: Record<string, MessageKey> = {
  under1: "dashboard.riders.freq.under1",
  "1to2": "dashboard.riders.freq.1to2",
  "2to3": "dashboard.riders.freq.2to3",
  "3plus": "dashboard.riders.freq.3plus",
};

const SEGMENT_KEYS: Record<string, MessageKey> = {
  independent: "dashboard.riders.segment.independent",
  fleet: "dashboard.riders.segment.fleet",
  owner_rider: "dashboard.riders.segment.ownerRider",
};

/** Demand: who rides, how often, who stopped, and who cannot swap next time. */
export function RidersTab({ preset, pathPrefix, onForbidden }: TabProps) {
  const { t } = useLocale();
  const { report, previous, error, refreshing } = useDashboardReport("riders", preset, parseRiders, onForbidden);
  const f = useDashboardFormat(report?.currency);
  if (!report) {
    return <TabPlaceholder error={error} />;
  }

  const { active, acquisition, topUps, live, thresholds } = report;
  const label = (map: Record<string, MessageKey>, key: string) => (map[key] ? t(map[key]) : key);

  return (
    <div className={`dash-tab${refreshing ? " dash-tab--refreshing" : ""}`}>
      {error ? <p className="resource-error" role="alert">{error}</p> : null}

      <section className="stats dash-kpis" aria-label={t("dashboard.riders.kpis")}>
        <Kpi
          hero
          label={t("dashboard.riders.activeInPeriod")}
          value={f.count(active.inPeriod)}
          note={t("dashboard.riders.swapsPerRiderPerDay", { value: f.maybe(active.swapsPerRiderPerDay, (v) => f.decimal(v, 2)) })}
          comparison={{ preset, current: active.inPeriod, previous: previous?.active.inPeriod, format: f.count }}
          href={sectionHref(pathPrefix, "riders")}
        />
        <Kpi
          label={t("dashboard.riders.rolling")}
          value={`${f.count(active.day)} · ${f.count(active.week)} · ${f.count(active.month)}`}
          note={t("dashboard.riders.rollingNote")}
        />
        <Kpi
          label={t("dashboard.riders.stickiness")}
          value={f.maybe(active.stickiness, (v) => f.percent(v, 0))}
          note={t("dashboard.riders.stickinessNote")}
        />
        <Kpi
          label={t("dashboard.riders.newRiders")}
          value={f.count(acquisition.registered)}
          note={t("dashboard.riders.activated", {
            count: f.count(acquisition.registeredActivated),
            rate: f.maybe(acquisition.activationRate, (v) => f.percent(v, 0)),
          })}
          comparison={{ preset, current: acquisition.registered, previous: previous?.acquisition.registered, format: f.count }}
        />
        <Kpi
          label={t("dashboard.riders.firstSwaps")}
          value={f.count(acquisition.firstSwaps)}
          note={t("dashboard.riders.daysToFirstSwap", {
            days: f.maybe(acquisition.medianDaysToFirstSwap, (v) => f.decimal(v)),
          })}
          comparison={{ preset, current: acquisition.firstSwaps, previous: previous?.acquisition.firstSwaps, format: f.count }}
        />
        <Kpi
          label={t("dashboard.riders.topUps")}
          value={f.money(topUps.walletCredit)}
          note={t("dashboard.riders.topUpsNote", {
            count: f.count(topUps.count),
            average: f.maybe(topUps.average, f.money),
            customers: f.count(topUps.customers),
          })}
          comparison={{ preset, current: topUps.walletCredit, previous: previous?.topUps.walletCredit, format: f.money }}
        />
      </section>

      <div className="dash-grid">
        <DashSection title={t("dashboard.riders.frequency")} caption={t("dashboard.riders.frequencyNote")}>
          <BarList
            label={t("dashboard.riders.frequency")}
            items={report.frequency.map((row) => ({
              key: row.bucket,
              label: label(FREQUENCY_KEYS, row.bucket),
              value: row.riders,
              display: f.count(row.riders),
            }))}
          />
        </DashSection>
        <DashSection title={t("dashboard.riders.segments")} caption={t("dashboard.riders.segmentsNote")}>
          <BarList
            label={t("dashboard.riders.segments")}
            items={report.segments.map((row) => ({
              key: row.segment,
              label: label(SEGMENT_KEYS, row.segment),
              note: t("dashboard.riders.segmentSwaps", { count: f.count(row.swaps) }),
              value: row.riders,
              display: f.count(row.riders),
            }))}
          />
        </DashSection>
      </div>

      {live ? (
        <>
          <NowHeading generatedAt={report.generatedAt} format={f} />
          <section className="stats dash-kpis" aria-label={t("dashboard.riders.now")}>
            <Kpi
              label={t("dashboard.riders.prepaid")}
              value={f.money(live.wallets.prepaid)}
              note={t("dashboard.riders.prepaidNote", {
                riders: f.money(live.wallets.riderWallets),
                fleets: f.money(live.wallets.fleetWallets),
              })}
            />
            <Kpi
              label={t("dashboard.riders.minimumBalance")}
              value={f.maybe(live.wallets.minimumBalance, f.money)}
              note={
                live.wallets.minimumBalance == null
                  ? t("dashboard.riders.feeNotConfigured")
                  : t("dashboard.riders.minimumBalanceNote")
              }
            />
            <Kpi
              label={t("dashboard.riders.bikes")}
              value={f.count(live.bikes.active)}
              note={t("dashboard.riders.bikesNote", {
                reserved: f.count(live.bikes.reserved),
                available: f.count(live.bikes.available),
                inStock: f.count(live.bikes.inStock),
              })}
              href={sectionHref(pathPrefix, "bikes")}
            />
            <Kpi
              label={t("dashboard.riders.cardsExpiring", { days: thresholds.cardExpiryDays })}
              value={f.count(live.cards.expiringSoon)}
              href={sectionHref(pathPrefix, "cards")}
            />
          </section>

          <AttentionList
            title={t("dashboard.needsAttention")}
            allClear={t("dashboard.allClear")}
            entries={[
              {
                key: "belowMinimum",
                count: live.wallets.belowMinimum?.count ?? 0,
                label: t("dashboard.riders.belowMinimum", { days: thresholds.activeRiderDays }),
                detail: live.wallets.belowMinimum ? (
                  <>
                    <MiniTable
                      caption={t("dashboard.riders.belowMinimum", { days: thresholds.activeRiderDays })}
                      rows={live.wallets.belowMinimum.items}
                      rowKey={(row) => row.userId}
                      columns={[
                        { key: "name", header: t("dashboard.col.rider"), render: (row) => row.name },
                        { key: "phone", header: t("dashboard.col.phone"), render: (row) => row.phone ?? "—" },
                        { key: "last", header: t("dashboard.col.lastSwap"), render: (row) => f.dateTime(row.lastSwapAt) },
                        {
                          key: "balance",
                          header: t("dashboard.col.balance"),
                          align: "right",
                          render: (row) => f.maybe(row.balance, f.money),
                        },
                      ]}
                    />
                    <CappedNote shown={live.wallets.belowMinimum.items.length} total={live.wallets.belowMinimum.count} />
                  </>
                ) : undefined,
              },
              {
                key: "lapsed",
                count: live.lapsed.count,
                label: t("dashboard.riders.lapsed", {
                  quiet: thresholds.lapsedQuietDays,
                  lookback: thresholds.lapsedLookbackDays,
                }),
                detail: (
                  <>
                    <MiniTable
                      caption={t("dashboard.riders.lapsedCaption")}
                      rows={live.lapsed.items}
                      rowKey={(row) => row.userId}
                      columns={[
                        { key: "name", header: t("dashboard.col.rider"), render: (row) => row.name },
                        { key: "phone", header: t("dashboard.col.phone"), render: (row) => row.phone ?? "—" },
                        { key: "last", header: t("dashboard.col.lastSwap"), render: (row) => f.dateTime(row.lastSwapAt) },
                        { key: "swaps", header: t("dashboard.col.swaps"), align: "right", render: (row) => f.count(row.swaps) },
                      ]}
                    />
                    <CappedNote shown={live.lapsed.items.length} total={live.lapsed.count} />
                  </>
                ),
              },
              {
                key: "idle",
                count: live.bikes.idle.count,
                label: t("dashboard.riders.idleBikes", { days: thresholds.idleBikeDays }),
                detail: (
                  <>
                    <MiniTable
                      caption={t("dashboard.riders.idleBikes", { days: thresholds.idleBikeDays })}
                      rows={live.bikes.idle.items}
                      rowKey={(row) => row.bikeId}
                      columns={[
                        { key: "bike", header: t("dashboard.col.bike"), render: (row) => row.plateNumber ?? `#${row.bikeId}` },
                        { key: "rider", header: t("dashboard.col.rider"), render: (row) => row.riderName },
                        { key: "phone", header: t("dashboard.col.phone"), render: (row) => row.phone ?? "—" },
                        { key: "last", header: t("dashboard.col.lastSwap"), render: (row) => f.dateTime(row.lastSwapAt) },
                      ]}
                    />
                    <CappedNote shown={live.bikes.idle.items.length} total={live.bikes.idle.count} />
                  </>
                ),
              },
              {
                key: "noCard",
                count: live.cards.ridersWithoutUsableCard.count,
                label: t("dashboard.riders.noCard"),
                href: sectionHref(pathPrefix, "cards"),
                detail: (
                  <>
                    <MiniTable
                      caption={t("dashboard.riders.noCard")}
                      rows={live.cards.ridersWithoutUsableCard.items}
                      rowKey={(row) => `${row.userId}-${row.bikeId}`}
                      columns={[
                        { key: "name", header: t("dashboard.col.rider"), render: (row) => row.name },
                        { key: "phone", header: t("dashboard.col.phone"), render: (row) => row.phone ?? "—" },
                        { key: "bike", header: t("dashboard.col.bike"), render: (row) => row.plateNumber ?? `#${row.bikeId}` },
                      ]}
                    />
                    <CappedNote
                      shown={live.cards.ridersWithoutUsableCard.items.length}
                      total={live.cards.ridersWithoutUsableCard.count}
                    />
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
