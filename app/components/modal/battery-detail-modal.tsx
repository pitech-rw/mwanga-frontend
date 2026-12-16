"use client";

import { batteryIsNonAssignable } from "@/lib/battery-status";
import { translateEnum } from "@/lib/i18n/translate";
import type { ResourceDetailPayload } from "@/lib/resource-detail";
import { userDisplayName } from "@/lib/user-display";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import { asRecord, bikeLabel, DetailPanel, finiteNumber, formatLocalDateTime, nonEmptyText } from "./detail-parts";
import { Modal } from "./modal";

/** Mirrors the server's `BATTERY_AVAILABLE_SOC_MIN_EXCLUSIVE`: a pack is swap-ready above this charge. */
export const BATTERY_SWAP_READY_SOC_EXCLUSIVE = 80;

type BatteryDetailModalProps = {
  open: boolean;
  payload: ResourceDetailPayload;
  onClose: () => void;
};

/** Read-only battery view: charge, health and where the pack is, then its specification. */
export function BatteryDetailModal({ open, payload, onClose }: BatteryDetailModalProps) {
  const { t, locale } = useLocale();
  const pack = payload.row;

  const serial = nonEmptyText(pack.serialNumber) ?? `#${String(pack.id)}`;
  const status = nonEmptyText(pack.status);
  const station = asRecord(pack.station);
  const bike = asRecord(pack.bike);
  const rider = asRecord(pack.rider);
  const soc = finiteNumber(pack.soc);
  const soh = finiteNumber(pack.soh);
  const capacity = finiteNumber(pack.capacity);
  const voltage = finiteNumber(pack.voltage);
  const outOfService = batteryIsNonAssignable(status);

  const stationLabel = station
    ? [nonEmptyText(station.code), nonEmptyText(station.name)].filter(Boolean).join(" — ") || `#${String(station.id)}`
    : pack.stationId != null
      ? `#${String(pack.stationId)}`
      : null;
  const location = bike
    ? t("batteryDetail.onBike", { bike: bikeLabel(bike) })
    : stationLabel
      ? t("batteryDetail.atStation", { station: stationLabel })
      : t("batteryDetail.inWarehouse");
  const locationHint = bike
    ? nonEmptyText(bike.model)
    : stationLabel
      ? null
      : t("batteryDetail.inWarehouseHint");
  const riderName = rider && typeof rider.id === "number" ? userDisplayName(rider as { id: number }) : null;

  // Charge only matters for swaps while the pack is off a bike.
  const belowSwapLevel = !bike && soc != null && soc <= BATTERY_SWAP_READY_SOC_EXCLUSIVE;

  return (
    <Modal
      open={open}
      size="lg"
      title={t("batteryDetail.title", { label: serial })}
      headerExtra={status ? <Badge status={status} /> : null}
      onClose={onClose}
      dirty={false}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("bikeDetail.close")}
        </button>
      }
    >
      <section className="stats stats--compact" aria-label={t("batteryDetail.figures")}>
        <article className={belowSwapLevel ? "card stat stat--warning" : "card stat"}>
          <span>{t("batteryDetail.charge")}</span>
          <strong>{soc != null ? `${soc}%` : "—"}</strong>
          {!bike && soc != null ? (
            <small>
              {belowSwapLevel
                ? t("batteryDetail.belowSwapLevel", { level: BATTERY_SWAP_READY_SOC_EXCLUSIVE })
                : t("batteryDetail.swapReady")}
            </small>
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("batteryDetail.health")}</span>
          <strong>{soh != null ? `${soh}%` : "—"}</strong>
          <small>{t("batteryDetail.cycles", { count: finiteNumber(pack.cycleCount) ?? 0 })}</small>
        </article>
        <article className="card stat">
          <span>{t("batteryDetail.location")}</span>
          <strong>{location}</strong>
          {locationHint ? <small>{locationHint}</small> : null}
        </article>
      </section>

      {outOfService ? (
        <div className="alert alert--danger" role="status">
          <strong>{t("batteryDetail.outOfService", { status: translateEnum(locale, status ?? "") })}</strong>{" "}
          {t("batteryDetail.outOfServiceHint")}
        </div>
      ) : null}

      <div className="detail-grid">
        <DetailPanel
          title={t("batteryDetail.pack")}
          rows={[
            [t("bikeDetail.serial"), serial],
            [t("batteryDetail.manufacturer"), nonEmptyText(pack.manufacturer) ?? "—"],
            nonEmptyText(pack.oem) ? [t("batteryDetail.oem"), nonEmptyText(pack.oem)] : null,
            [t("bikeDetail.model"), nonEmptyText(pack.model) ?? "—"],
            [t("batteryDetail.type"), nonEmptyText(pack.batteryType) ? translateEnum(locale, String(pack.batteryType)) : "—"],
            [t("batteryDetail.capacity"), capacity != null ? `${capacity} kWh` : "—"],
            [t("batteryDetail.voltage"), voltage != null ? `${voltage} V` : "—"],
            [t("bikeDetail.added"), formatLocalDateTime(pack.createdAt, locale)],
            [t("bikeDetail.updated"), formatLocalDateTime(pack.updatedAt, locale)],
          ]}
        />
        <DetailPanel
          title={t("batteryDetail.placement")}
          rows={[
            [t("batteryDetail.status"), status ? translateEnum(locale, status) : "—"],
            [t("batteryDetail.station"), stationLabel ?? "—"],
            [t("batteryDetail.bike"), bike ? bikeLabel(bike) : t("batteryDetail.notMounted")],
            riderName ? [t("bikeDetail.rider"), riderName] : null,
          ]}
        />
      </div>
    </Modal>
  );
}
