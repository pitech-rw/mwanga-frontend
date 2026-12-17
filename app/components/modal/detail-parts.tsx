"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permission-strings";
import { formatSaleDate, formatSaleMoney, type SaleRow } from "@/lib/sales";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import { SaleDetailModal } from "./sale-detail-modal";

/** Shared pieces of the read-only asset views (bike, battery, inventory item). */

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

export function nonEmptyText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function finiteNumber(value: unknown): number | null {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

/** Date and time in the viewer's own time zone; the API sends UTC instants. */
export function formatLocalDateTime(value: unknown, locale: string): string {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

/** A bike's display label: plate, else chassis (plates are optional), else its id. */
export function bikeLabel(bike: Record<string, unknown>): string {
  return nonEmptyText(bike.plateNumber) ?? nonEmptyText(bike.chassisNumber) ?? `#${String(bike.id)}`;
}

/** One labelled panel of rows; `null` rows are skipped. */
export function DetailPanel({ title, rows }: { title: string; rows: ([string, ReactNode] | null)[] }) {
  return (
    <div className="record-detail-summary" role="region" aria-label={title}>
      <p className="record-detail-summary-label">{title}</p>
      <ul className="record-detail-summary-list">
        {rows
          .filter((row): row is [string, ReactNode] => row != null)
          .map(([label, value], index) => (
            <li key={`${index}-${label}`}>
              <span>{label}</span>
              <strong>{value}</strong>
            </li>
          ))}
      </ul>
    </div>
  );
}

export function DetailPhotos({ title, images }: { title: string; images?: { label: string; url: string }[] }) {
  return (
    <>
      {images?.map((image) => (
        <section key={image.url} className="detail-section">
          <div className="detail-section-head">
            <h3>{title}</h3>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- API/R2 hosted uploads */}
          <img src={image.url} alt="" className="record-detail-image" />
        </section>
      ))}
    </>
  );
}

/**
 * A bike's sale history, newest first. Shown only with `sales:read`; a sale number opens the sale
 * view on top, and any change made there reloads the list.
 */
export function BikeSalesSection({
  open,
  bikeId,
  permissions,
}: {
  open: boolean;
  bikeId: number | null;
  permissions: readonly string[];
}) {
  const { t, locale } = useLocale();
  const canReadSales = userMayUsePermission(permissions, PERMISSIONS.sales.read);
  // Keyed by bike, so the previous bike's sales never flash in.
  const [sales, setSales] = useState<{ bikeId: number; rows: SaleRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openSaleId, setOpenSaleId] = useState<number | null>(null);

  const load = useCallback(async (id: number) => {
    setError(null);
    try {
      const response = await authFetch(`/sales?bikeId=${id}`);
      if (!response.ok) {
        setError(await userMessageFromResponse("load", response));
        return;
      }
      const data = (await response.json()) as unknown;
      setSales({ bikeId: id, rows: Array.isArray(data) ? (data as SaleRow[]) : [] });
    } catch {
      setError(userMessageForNetwork("load"));
    }
  }, []);

  useEffect(() => {
    if (!open || bikeId == null || !canReadSales) {
      return;
    }
    queueMicrotask(() => void load(bikeId));
  }, [open, bikeId, canReadSales, load]);

  if (!canReadSales) {
    return null;
  }

  const rows = sales?.bikeId === bikeId ? sales.rows : null;

  return (
    <section className="detail-section" aria-label={t("bikeDetail.sales")}>
      <div className="detail-section-head">
        <h3>{t("bikeDetail.sales")}</h3>
        {rows && rows.length > 0 ? <span>{rows.length}</span> : null}
      </div>
      {error ? (
        <div className="alert alert--danger">{error}</div>
      ) : rows == null ? (
        <p className="sub">{t("bikeDetail.salesLoading")}</p>
      ) : rows.length === 0 ? (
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
              {rows.map((sale) => (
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

      <SaleDetailModal
        saleId={openSaleId}
        permissions={permissions}
        onClose={() => setOpenSaleId(null)}
        onChanged={() => {
          if (bikeId != null) {
            void load(bikeId);
          }
        }}
      />
    </section>
  );
}
