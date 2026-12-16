"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { translateEnum } from "@/lib/i18n/translate";
import { PERMISSIONS } from "@/lib/permission-strings";
import {
  cents,
  formatSaleDate,
  formatSaleMoney,
  handoverShortfallCents,
  isOverdue,
  SALE_STATUSES,
  saleBikeLabel,
  type SaleRow,
} from "@/lib/sales";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { Badge } from "@/app/components/badge/badge";
import { useLocale } from "@/app/components/misc/locale";
import { CreateSaleModal } from "@/app/components/modal/create-sale-modal";
import { SaleDetailModal, type SaleAction } from "@/app/components/modal/sale-detail-modal";
import { DataTable, type Column, type DataTableSelectFilter } from "@/app/components/table/data-table";
import { TableRowActionsMenu, type TableRowMenuItem } from "@/app/components/table/table-row-actions-menu";

type SalesPanelProps = {
  permissions: readonly string[];
  onForbidden?: () => void;
  onSuccess?: (message: string) => void;
  onError?: (message: string) => void;
};

/**
 * Bike sales: back office records sales, takes payments and hands bikes over from stock;
 * an owner portal user sees their own purchases (scoped by the API) without the actions.
 */
export function SalesPanel({ permissions, onForbidden, onSuccess, onError }: SalesPanelProps) {
  const { t, locale } = useLocale();
  const [rows, setRows] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<{ id: number; action: SaleAction | null } | null>(null);

  const canWrite = userMayUsePermission(permissions, PERMISSIONS.sales.write);
  const canHandover = userMayUsePermission(permissions, PERMISSIONS.sales.handover);
  const canCancel = userMayUsePermission(permissions, PERMISSIONS.sales.cancel);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch("/sales");
      if (response.status === 401) {
        onForbidden?.();
        return;
      }
      if (!response.ok) {
        setError(await userMessageFromResponse("load", response));
        setRows([]);
        return;
      }
      const data = (await response.json()) as unknown;
      setRows(Array.isArray(data) ? (data as SaleRow[]) : []);
    } catch {
      setError(userMessageForNetwork("load"));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [onForbidden]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const money = useCallback(
    (row: SaleRow, value: string) => formatSaleMoney(value, locale, row.currency),
    [locale],
  );

  const menuItems = useCallback(
    (row: SaleRow): TableRowMenuItem[] => {
      const open = (action: SaleAction | null) => () => setDetail({ id: row.id, action });
      const items: TableRowMenuItem[] = [{ id: "view", label: t("sales.action.view"), onSelect: open(null) }];
      const takesPayments = (row.status === "reserved" || row.status === "delivered") && cents(row.arrears.balance) > 0;
      if (canWrite && takesPayments) {
        items.push({ id: "payment", label: t("sales.action.payment"), onSelect: open("payment") });
      }
      // Handover only once the payment condition is met (full price, or the deposit).
      if (canHandover && row.status === "reserved" && handoverShortfallCents(row) === 0) {
        items.push({ id: "handover", label: t("sales.action.handover"), onSelect: open("handover") });
      }
      if (canCancel && row.status === "reserved") {
        items.push({ id: "cancel", label: t("sales.action.cancel"), onSelect: open("cancel") });
      }
      return items;
    },
    [canCancel, canHandover, canWrite, t],
  );

  const columns = useMemo((): Column<SaleRow>[] => {
    const amount = (key: string, header: string, value: (row: SaleRow) => string): Column<SaleRow> => ({
      key,
      header,
      align: "right",
      sortable: true,
      sortValue: (row) => cents(value(row)),
      render: (row) => money(row, value(row)),
    });

    return [
      {
        key: "sale",
        header: t("sales.col.sale"),
        sortable: true,
        sortValue: (row) => row.saleNumber,
        searchValue: (row) => row.saleNumber,
        render: (row) => row.saleNumber,
      },
      {
        key: "owner",
        header: t("sales.col.owner"),
        sortable: true,
        sortValue: (row) => row.owner?.name ?? "",
        searchValue: (row) => [row.owner?.name ?? "", row.owner?.phone ?? ""].join(" "),
        render: (row) => (
          <>
            {row.owner?.name ?? "—"}
            {row.buyerRides ? (
              <>
                {" "}
                <span className="badge muted">{t("sales.buyerRides")}</span>
              </>
            ) : null}
          </>
        ),
      },
      {
        key: "bike",
        header: t("sales.col.bike"),
        sortable: true,
        sortValue: (row) => (row.bike ? saleBikeLabel(row.bike) : ""),
        searchValue: (row) =>
          [row.bike?.plateNumber ?? "", row.bike?.chassisNumber ?? "", row.bike?.serialNumber ?? ""].join(" "),
        render: (row) => saleBikeLabel(row.bike),
      },
      {
        key: "plan",
        header: t("sales.col.plan"),
        render: (row) =>
          row.paymentPlan === "instalment" && row.instalmentFrequency
            ? t("sales.planInstalments", {
                count: row.instalmentCount ?? 0,
                amount: money(row, row.instalmentAmount ?? "0"),
                frequency: translateEnum(locale, row.instalmentFrequency),
              })
            : translateEnum(locale, row.paymentPlan),
      },
      amount("total", t("sales.col.total"), (row) => row.totalPrice),
      amount("paid", t("sales.col.paid"), (row) => row.amountPaid),
      amount("balance", t("sales.col.balance"), (row) => row.arrears.balance),
      {
        key: "status",
        header: t("sales.col.status"),
        sortable: true,
        sortValue: (row) => row.status,
        render: (row) => (
          <>
            <Badge status={row.status} />
            {isOverdue(row) ? (
              <>
                {" "}
                <span className="badge danger">
                  {t("sales.overdueBadge", { amount: money(row, row.arrears.overdueAmount) })}
                </span>
              </>
            ) : null}
          </>
        ),
      },
      {
        key: "date",
        header: t("sales.col.date"),
        sortable: true,
        sortValue: (row) => new Date(row.createdAt).getTime(),
        render: (row) => formatSaleDate(row.createdAt, locale),
      },
      {
        key: "actions",
        header: t("sales.col.actions"),
        render: (row) => (
          <div className="table-actions-cell">
            <TableRowActionsMenu items={menuItems(row)} />
          </div>
        ),
      },
    ];
  }, [locale, menuItems, money, t]);

  const filters = useMemo(
    (): DataTableSelectFilter<SaleRow>[] => [
      {
        id: "status",
        label: t("sales.filter.status"),
        defaultValue: "",
        options: [
          { value: "", label: t("sales.filter.all") },
          ...SALE_STATUSES.map((status) => ({ value: status, label: translateEnum(locale, status) })),
        ],
        match: (row, value) => !value || row.status === value,
      },
      {
        id: "payment",
        label: t("sales.filter.payment"),
        defaultValue: "",
        options: [
          { value: "", label: t("sales.filter.all") },
          { value: "overdue", label: t("sales.filter.overdue") },
        ],
        match: (row, value) => !value || isOverdue(row),
      },
    ],
    [locale, t],
  );

  const open = rows.filter((row) => row.status === "reserved").length;
  const overdue = rows.filter(isOverdue).length;

  return (
    <article className="card panel">
      <div className="panel-head">
        <div>
          <p className="sub">{t("sales.summary", { total: rows.length, open, overdue })}</p>
        </div>
        {canWrite ? (
          <div className="panel-head-actions">
            <button type="button" className="btn primary" onClick={() => setCreating(true)}>
              {t("sales.new")}
            </button>
          </div>
        ) : null}
      </div>

      {error ? <p className="resource-error">{error}</p> : null}

      <DataTable
        className="data-table-panel"
        columns={columns}
        rows={rows}
        loading={loading}
        rowKey={(row) => row.id}
        onRowClick={(row) => setDetail({ id: row.id, action: null })}
        empty={error ? t("sales.loadFailed") : t("sales.empty")}
        searchPlaceholder={t("sales.searchPlaceholder")}
        selectFilters={filters}
        sortOptions={columns
          .filter((column) => column.sortable)
          .map((column) => ({ key: column.key, label: column.header }))}
        defaultSortKey="date"
        defaultSortDirection="desc"
      />

      <CreateSaleModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(sale) => {
          onSuccess?.(t("sales.toast.created", { saleNumber: sale.saleNumber }));
          void load();
          setDetail({ id: sale.id, action: null });
        }}
        onError={onError}
      />

      <SaleDetailModal
        saleId={detail?.id ?? null}
        initialAction={detail?.action ?? null}
        permissions={permissions}
        onClose={() => setDetail(null)}
        onChanged={(action) => {
          onSuccess?.(
            action === "payment"
              ? t("sales.toast.payment")
              : action === "handover"
                ? t("sales.toast.handover")
                : t("sales.toast.cancelled"),
          );
          void load();
        }}
      />
    </article>
  );
}
