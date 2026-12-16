"use client";

import { batteryIsNonAssignable } from "@/lib/battery-status";
import { translateEnum, translateEnumLabel } from "@/lib/i18n/translate";
import { movementDetailsLabel } from "@/lib/movement-details";
import type { ResourceDetailPayload } from "@/lib/resource-detail";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import { BATTERY_SWAP_READY_SOC_EXCLUSIVE } from "./battery-detail-modal";
import {
  asRecord,
  bikeLabel,
  BikeSalesSection,
  DetailPanel,
  DetailPhotos,
  finiteNumber,
  formatLocalDateTime,
  nonEmptyText,
} from "./detail-parts";
import { Modal } from "./modal";

type InventoryDetailModalProps = {
  open: boolean;
  payload: ResourceDetailPayload;
  permissions: readonly string[];
  onClose: () => void;
};

type Movement = { id: number; kind: string; details: string | null; createdAt: string };

function movementsOf(value: unknown): Movement[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map(asRecord)
    .filter((m): m is Record<string, unknown> => m != null && typeof m.id === "number")
    .map((m) => ({
      id: m.id as number,
      kind: nonEmptyText(m.kind) ?? "—",
      details: nonEmptyText(m.details),
      createdAt: typeof m.createdAt === "string" ? m.createdAt : "",
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

/** Whole days between two instants, never negative. */
function daysBetween(from: unknown, to: Date): number | null {
  if (typeof from !== "string") {
    return null;
  }
  const start = new Date(from).getTime();
  return Number.isNaN(start) ? null : Math.max(0, Math.floor((to.getTime() - start) / 86_400_000));
}

/** Read-only warehouse stock view: the asset, where it is held, and its movement history. */
export function InventoryDetailModal({ open, payload, permissions, onClose }: InventoryDetailModalProps) {
  const { t, locale } = useLocale();
  const item = payload.row;
  const isBattery = item.kind === "battery";
  const bike = asRecord(item.bike);
  const pack = asRecord(item.battery);
  const asset = isBattery ? pack : bike;
  const warehouse = asRecord(item.warehouse);
  const movements = movementsOf(item.movements);

  const label = isBattery
    ? (nonEmptyText(pack?.serialNumber) ?? `#${String(item.batteryId ?? item.id)}`)
    : bike
      ? bikeLabel(bike)
      : `#${String(item.bikeId ?? item.id)}`;
  const status = nonEmptyText(asset?.status);
  const warehouseName = nonEmptyText(warehouse?.name) ?? (item.warehouseId != null ? `#${String(item.warehouseId)}` : "—");
  const warehouseCode = nonEmptyText(warehouse?.code);
  const daysInStock = daysBetween(item.receivedAt, new Date());
  const soc = finiteNumber(pack?.soc);
  const soh = finiteNumber(pack?.soh);
  const capacity = finiteNumber(pack?.capacity);
  const voltage = finiteNumber(pack?.voltage);
  const belowSwapLevel = isBattery && soc != null && soc <= BATTERY_SWAP_READY_SOC_EXCLUSIVE;
  const outOfService = isBattery && batteryIsNonAssignable(status);

  return (
    <Modal
      open={open}
      size="lg"
      title={t("inventoryDetail.title", { kind: translateEnumLabel(locale, isBattery ? "battery" : "bike"), label })}
      headerExtra={status ? <Badge status={status} /> : null}
      onClose={onClose}
      dirty={false}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("bikeDetail.close")}
        </button>
      }
    >
      <section className="stats stats--compact" aria-label={t("inventoryDetail.figures")}>
        <article className="card stat">
          <span>{t("inventoryDetail.warehouse")}</span>
          <strong>{warehouseName}</strong>
          {warehouseCode ? <small>{warehouseCode}</small> : null}
        </article>
        <article className="card stat">
          <span>{t("inventoryDetail.received")}</span>
          <strong>{formatLocalDateTime(item.receivedAt, locale)}</strong>
          {daysInStock != null ? <small>{t("inventoryDetail.daysInStock", { count: daysInStock })}</small> : null}
        </article>
        {isBattery ? (
          <article className={belowSwapLevel ? "card stat stat--warning" : "card stat"}>
            <span>{t("batteryDetail.charge")}</span>
            <strong>{soc != null ? `${soc}%` : "—"}</strong>
            {soc != null ? (
              <small>
                {belowSwapLevel
                  ? t("batteryDetail.belowSwapLevel", { level: BATTERY_SWAP_READY_SOC_EXCLUSIVE })
                  : t("batteryDetail.swapReady")}
              </small>
            ) : null}
          </article>
        ) : (
          <article className="card stat stat--warning">
            <span>{t("bikeDetail.battery")}</span>
            <strong>{t("bikeDetail.noBattery")}</strong>
            <small>{t("bikeDetail.noBatteryStockHint")}</small>
          </article>
        )}
      </section>

      {outOfService ? (
        <div className="alert alert--danger" role="status">
          <strong>{t("batteryDetail.outOfService", { status: translateEnum(locale, status ?? "") })}</strong>{" "}
          {t("batteryDetail.outOfServiceHint")}
        </div>
      ) : null}

      <div className="detail-grid">
        {isBattery ? (
          <DetailPanel
            title={t("batteryDetail.pack")}
            rows={[
              [t("bikeDetail.serial"), nonEmptyText(pack?.serialNumber) ?? "—"],
              [t("batteryDetail.manufacturer"), nonEmptyText(pack?.manufacturer) ?? "—"],
              nonEmptyText(pack?.oem) ? [t("batteryDetail.oem"), nonEmptyText(pack?.oem)] : null,
              [t("bikeDetail.model"), nonEmptyText(pack?.model) ?? "—"],
              [t("batteryDetail.type"), nonEmptyText(pack?.batteryType) ? translateEnum(locale, String(pack?.batteryType)) : "—"],
              [t("batteryDetail.capacity"), capacity != null ? `${capacity} kWh` : "—"],
              [t("batteryDetail.voltage"), voltage != null ? `${voltage} V` : "—"],
              [t("batteryDetail.health"), soh != null ? `${soh}%` : "—"],
              [t("batteryDetail.cyclesLabel"), String(finiteNumber(pack?.cycleCount) ?? 0)],
            ]}
          />
        ) : (
          <DetailPanel
            title={t("bikeDetail.vehicle")}
            rows={[
              [t("bikeDetail.plate"), nonEmptyText(bike?.plateNumber) ?? t("bikeDetail.noPlate")],
              [t("bikeDetail.chassis"), nonEmptyText(bike?.chassisNumber) ?? "—"],
              nonEmptyText(bike?.serialNumber) ? [t("bikeDetail.serial"), nonEmptyText(bike?.serialNumber)] : null,
              [t("bikeDetail.model"), nonEmptyText(bike?.model) ?? "—"],
            ]}
          />
        )}
        <DetailPanel
          title={t("inventoryDetail.stock")}
          rows={[
            [t("inventoryDetail.warehouse"), warehouseCode ? `${warehouseCode} — ${warehouseName}` : warehouseName],
            [t("inventoryDetail.received"), formatLocalDateTime(item.receivedAt, locale)],
            [t("bikeDetail.updated"), formatLocalDateTime(item.updatedAt, locale)],
            [t("inventoryDetail.notes"), nonEmptyText(item.notes) ?? "—"],
          ]}
        />
      </div>

      {!isBattery ? (
        <BikeSalesSection
          open={open}
          bikeId={typeof item.bikeId === "number" ? item.bikeId : null}
          permissions={permissions}
        />
      ) : null}

      <section className="detail-section" aria-label={t("inventoryDetail.movements")}>
        <div className="detail-section-head">
          <h3>{t("inventoryDetail.movements")}</h3>
          {movements.length > 0 ? <span>{movements.length}</span> : null}
        </div>
        {movements.length === 0 ? (
          <p className="empty-note">{t("inventoryDetail.noMovements")}</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t("inventoryDetail.movementDate")}</th>
                  <th>{t("inventoryDetail.movementKind")}</th>
                  <th>{t("inventoryDetail.movementDetails")}</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{formatLocalDateTime(movement.createdAt, locale)}</td>
                    <td>{translateEnumLabel(locale, movement.kind)}</td>
                    <td>{movementDetailsLabel(movement.details, t, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!isBattery ? <DetailPhotos title={t("bikeDetail.photo")} images={payload.images} /> : null}
    </Modal>
  );
}
