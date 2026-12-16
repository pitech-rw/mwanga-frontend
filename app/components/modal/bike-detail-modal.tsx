"use client";

import { translateEnum } from "@/lib/i18n/translate";
import type { ResourceDetailPayload } from "@/lib/resource-detail";
import { userDisplayName } from "@/lib/user-display";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import {
  asRecord,
  bikeLabel,
  BikeSalesSection,
  DetailPanel,
  DetailPhotos,
  formatLocalDateTime,
  nonEmptyText,
} from "./detail-parts";
import { Modal } from "./modal";

type BikeDetailModalProps = {
  open: boolean;
  payload: ResourceDetailPayload;
  permissions: readonly string[];
  onClose: () => void;
};

/** Read-only bike view: battery, owner and rider up front, then vehicle and assignment details. */
export function BikeDetailModal({ open, payload, permissions, onClose }: BikeDetailModalProps) {
  const { t, locale } = useLocale();
  const bike = payload.row;
  const bikeId = typeof bike.id === "number" ? bike.id : null;

  const plate = nonEmptyText(bike.plateNumber);
  const chassis = nonEmptyText(bike.chassisNumber);
  const serial = nonEmptyText(bike.serialNumber);
  const status = nonEmptyText(bike.status);
  const owner = asRecord(bike.owner);
  const rider = asRecord(bike.rider);
  const pack = asRecord(bike.currentBattery);
  const hasBattery = pack != null || bike.currentBatteryId != null;
  const inStock = owner == null && bike.ownerId == null;

  const ownerName = nonEmptyText(owner?.name);
  const ownerContact = [nonEmptyText(owner?.phone), nonEmptyText(owner?.email)].filter(Boolean).join(" · ");
  const riderName = rider && typeof rider.id === "number" ? userDisplayName(rider as { id: number }) : null;
  const riderPhone = nonEmptyText(rider?.phone);
  const packSerial =
    nonEmptyText(pack?.serialNumber) ?? (bike.currentBatteryId != null ? `#${String(bike.currentBatteryId)}` : null);
  const packStatus = nonEmptyText(pack?.status);

  return (
    <Modal
      open={open}
      size="lg"
      title={t("bikeDetail.title", { label: bikeLabel(bike) })}
      headerExtra={status ? <Badge status={status} /> : null}
      onClose={onClose}
      dirty={false}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("bikeDetail.close")}
        </button>
      }
    >
      <section className="stats stats--compact" aria-label={t("bikeDetail.figures")}>
        <article className={hasBattery ? "card stat" : inStock ? "card stat stat--warning" : "card stat stat--danger"}>
          <span>{t("bikeDetail.battery")}</span>
          <strong>{hasBattery ? packSerial : t("bikeDetail.noBattery")}</strong>
          {hasBattery && typeof pack?.soc === "number" ? (
            <small>{t("bikeDetail.batteryCharge", { soc: pack.soc, soh: typeof pack.soh === "number" ? pack.soh : "—" })}</small>
          ) : null}
        </article>
        <article className="card stat">
          <span>{t("bikeDetail.owner")}</span>
          <strong>{ownerName ?? (inStock ? t("bikeDetail.inWarehouse") : `#${String(bike.ownerId)}`)}</strong>
          {ownerContact ? <small>{ownerContact}</small> : null}
        </article>
        <article className="card stat">
          <span>{t("bikeDetail.rider")}</span>
          <strong>{riderName ?? t("bikeDetail.noRider")}</strong>
          {riderPhone ? <small>{riderPhone}</small> : null}
        </article>
      </section>

      {!hasBattery ? (
        <div className={inStock ? "alert alert--warning" : "alert alert--danger"} role="status">
          <strong>{t("bikeDetail.noBattery")}.</strong>{" "}
          {inStock ? t("bikeDetail.noBatteryStockHint") : t("bikeDetail.noBatteryFleetHint")}
        </div>
      ) : null}

      <div className="detail-grid">
        <DetailPanel
          title={t("bikeDetail.vehicle")}
          rows={[
            [t("bikeDetail.plate"), plate ?? t("bikeDetail.noPlate")],
            [t("bikeDetail.chassis"), chassis ?? "—"],
            serial ? [t("bikeDetail.serial"), serial] : null,
            [t("bikeDetail.model"), nonEmptyText(bike.model) ?? "—"],
            [t("bikeDetail.added"), formatLocalDateTime(bike.createdAt, locale)],
            [t("bikeDetail.updated"), formatLocalDateTime(bike.updatedAt, locale)],
          ]}
        />
        <DetailPanel
          title={t("bikeDetail.assignment")}
          rows={[
            [t("bikeDetail.owner"), ownerName ?? (inStock ? t("bikeDetail.inWarehouse") : "—")],
            ownerContact ? [t("bikeDetail.ownerContact"), ownerContact] : null,
            [t("bikeDetail.rider"), riderName ?? t("bikeDetail.noRider")],
            riderPhone ? [t("bikeDetail.riderPhone"), riderPhone] : null,
            rider?.lastLoginAt
              ? [t("bikeDetail.riderLastLogin"), formatLocalDateTime(rider.lastLoginAt, locale)]
              : null,
            [t("bikeDetail.battery"), hasBattery ? packSerial : t("bikeDetail.noBattery")],
            packStatus ? [t("bikeDetail.batteryStatus"), translateEnum(locale, packStatus)] : null,
          ]}
        />
      </div>

      <BikeSalesSection open={open} bikeId={bikeId} permissions={permissions} />
      <DetailPhotos title={t("bikeDetail.photo")} images={payload.images} />
    </Modal>
  );
}
