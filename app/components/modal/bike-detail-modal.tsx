"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { translateEnum } from "@/lib/i18n/translate";
import { PERMISSIONS } from "@/lib/permission-strings";
import type { ResourceDetailPayload } from "@/lib/resource-detail";
import { formatSaleDate, formatSaleMoney, type SaleRow } from "@/lib/sales";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { userDisplayName } from "@/lib/user-display";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import { Modal } from "./modal";
import { SaleDetailModal } from "./sale-detail-modal";

type BikeDetailModalProps = {
  open: boolean;
  payload: ResourceDetailPayload;
  permissions: readonly string[];
  onClose: () => void;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Date and time in the viewer's own time zone; the API sends UTC instants. */
function formatLocalDateTime(value: unknown, locale: string): string {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

/** Read-only bike view: battery, owner and rider up front, then vehicle and assignment details. */
export function BikeDetailModal({ open, payload, permissions, onClose }: BikeDetailModalProps) {
  const { t, locale } = useLocale();
  const bike = payload.row;
  const bikeId = typeof bike.id === "number" ? bike.id : null;
  const canReadSales = userMayUsePermission(permissions, PERMISSIONS.sales.read);

  // Sale history, newest first. `loadedFor` keeps the previous bike's sales from flashing in.
  const [sales, setSales] = useState<{ bikeId: number; rows: SaleRow[] } | null>(null);
  const [salesError, setSalesError] = useState<string | null>(null);
  const [openSaleId, setOpenSaleId] = useState<number | null>(null);

  const loadSales = useCallback(async (id: number) => {
    setSalesError(null);
    try {
      const response = await authFetch(`/sales?bikeId=${id}`);
      if (!response.ok) {
        setSalesError(await userMessageFromResponse("load", response));
        return;
      }
      const data = (await response.json()) as unknown;
      setSales({ bikeId: id, rows: Array.isArray(data) ? (data as SaleRow[]) : [] });
    } catch {
      setSalesError(userMessageForNetwork("load"));
    }
  }, []);

  useEffect(() => {
    if (!open || bikeId == null || !canReadSales) {
      return;
    }
    queueMicrotask(() => void loadSales(bikeId));
  }, [open, bikeId, canReadSales, loadSales]);

  const bikeSales = sales?.bikeId === bikeId ? sales.rows : null;

  const plate = text(bike.plateNumber);
  const chassis = text(bike.chassisNumber);
  const serial = text(bike.serialNumber);
  const status = text(bike.status);
  const owner = record(bike.owner);
  const rider = record(bike.rider);
  const pack = record(bike.currentBattery);
  const hasBattery = pack != null || bike.currentBatteryId != null;
  const inStock = owner == null && bike.ownerId == null;

  const label = plate ?? chassis ?? `#${String(bike.id)}`;
  const ownerName = text(owner?.name);
  const ownerContact = [text(owner?.phone), text(owner?.email)].filter(Boolean).join(" · ");
  const riderName = rider && typeof rider.id === "number" ? userDisplayName(rider as { id: number }) : null;
  const riderPhone = text(rider?.phone);
  const packSerial = text(pack?.serialNumber) ?? (bike.currentBatteryId != null ? `#${String(bike.currentBatteryId)}` : null);
  const packStatus = text(pack?.status);

  const row = (rowLabel: string, value: ReactNode) => (
    <li key={rowLabel}>
      <span>{rowLabel}</span>
      <strong>{value}</strong>
    </li>
  );

  return (
    <Modal
      open={open}
      size="lg"
      title={t("bikeDetail.title", { label })}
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
        <div className="record-detail-summary" role="region" aria-label={t("bikeDetail.vehicle")}>
          <p className="record-detail-summary-label">{t("bikeDetail.vehicle")}</p>
          <ul className="record-detail-summary-list">
            {row(t("bikeDetail.plate"), plate ?? t("bikeDetail.noPlate"))}
            {row(t("bikeDetail.chassis"), chassis ?? "—")}
            {serial ? row(t("bikeDetail.serial"), serial) : null}
            {row(t("bikeDetail.model"), text(bike.model) ?? "—")}
            {row(t("bikeDetail.added"), formatLocalDateTime(bike.createdAt, locale))}
            {row(t("bikeDetail.updated"), formatLocalDateTime(bike.updatedAt, locale))}
          </ul>
        </div>

        <div className="record-detail-summary" role="region" aria-label={t("bikeDetail.assignment")}>
          <p className="record-detail-summary-label">{t("bikeDetail.assignment")}</p>
          <ul className="record-detail-summary-list">
            {row(t("bikeDetail.owner"), ownerName ?? (inStock ? t("bikeDetail.inWarehouse") : "—"))}
            {ownerContact ? row(t("bikeDetail.ownerContact"), ownerContact) : null}
            {row(t("bikeDetail.rider"), riderName ?? t("bikeDetail.noRider"))}
            {riderPhone ? row(t("bikeDetail.riderPhone"), riderPhone) : null}
            {rider?.lastLoginAt ? row(t("bikeDetail.riderLastLogin"), formatLocalDateTime(rider.lastLoginAt, locale)) : null}
            {row(t("bikeDetail.battery"), hasBattery ? packSerial : t("bikeDetail.noBattery"))}
            {packStatus ? row(t("bikeDetail.batteryStatus"), translateEnum(locale, packStatus)) : null}
          </ul>
        </div>
      </div>

      {canReadSales ? (
        <section className="detail-section" aria-label={t("bikeDetail.sales")}>
          <div className="detail-section-head">
            <h3>{t("bikeDetail.sales")}</h3>
            {bikeSales && bikeSales.length > 0 ? <span>{bikeSales.length}</span> : null}
          </div>
          {salesError ? (
            <div className="alert alert--danger">{salesError}</div>
          ) : bikeSales == null ? (
            <p className="sub">{t("bikeDetail.salesLoading")}</p>
          ) : bikeSales.length === 0 ? (
            <p className="empty-note">{t("bikeDetail.noSales")}</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t("sales.col.sale")}</th>
                    <th>{t("sales.col.owner")}</th>
                    <th>{t("sales.col.date")}</th>
                    <th className="right">{t("sales.col.total")}</th>
                    <th className="right">{t("sales.col.paid")}</th>
                    <th>{t("sales.col.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {bikeSales.map((sale) => (
                    <tr key={sale.id}>
                      <td>
                        <button
                          type="button"
                          className="data-table-maps-link"
                          onClick={() => setOpenSaleId(sale.id)}
                          aria-label={t("bikeDetail.openSale", { saleNumber: sale.saleNumber })}
                        >
                          {sale.saleNumber}
                        </button>
                      </td>
                      <td>{sale.owner?.name ?? "—"}</td>
                      <td>{formatSaleDate(sale.createdAt, locale)}</td>
                      <td className="right">{formatSaleMoney(sale.totalPrice, locale, sale.currency)}</td>
                      <td className="right">{formatSaleMoney(sale.amountPaid, locale, sale.currency)}</td>
                      <td>
                        <Badge status={sale.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {payload.images?.map((image) => (
        <section key={image.url} className="detail-section">
          <div className="detail-section-head">
            <h3>{t("bikeDetail.photo")}</h3>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- API/R2 hosted uploads */}
          <img src={image.url} alt="" className="record-detail-image" />
        </section>
      ))}

      {canReadSales ? (
        <SaleDetailModal
          saleId={openSaleId}
          permissions={permissions}
          onClose={() => setOpenSaleId(null)}
          onChanged={() => {
            if (bikeId != null) {
              void loadSales(bikeId);
            }
          }}
        />
      ) : null}
    </Modal>
  );
}
