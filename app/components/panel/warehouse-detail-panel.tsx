"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useT } from "@/app/components/misc/locale";
import { useToast } from "@/app/components/misc/toast";
import { Badge } from "@/app/components/badge/badge";
import { CreateResourceModal } from "@/app/components/modal/create-resource-modal";
import { EditResourceModal, type EditResourceTarget } from "@/app/components/modal/edit-resource-modal";
import { IssueInventoryModal, type InventoryIssueTarget } from "@/app/components/modal/issue-inventory-modal";
import { CreateSaleModal } from "@/app/components/modal/create-sale-modal";
import {
  TransferInventoryModal,
  type TransferInventoryItem,
} from "@/app/components/modal/transfer-inventory-modal";
import { DataTable, type Column } from "@/app/components/table/data-table";
import { TableRowActionsMenu, type TableRowMenuItem } from "@/app/components/table/table-row-actions-menu";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { sectionHref } from "@/lib/nav-path";
import { PERMISSIONS } from "@/lib/permission-strings";
import { getLocalizedResourceUpdateFields } from "@/lib/resource-update-fields";
import {
  buildStationDetailBatteryFilters,
  buildWarehouseDetailMovementFilters,
  sortOptionsFromColumns,
} from "@/lib/resource-table-filters";
import {
  localizeRowActions,
  TABLE_ROW_ACTION_IDS,
  TABLE_ROW_ACTIONS_BY_SECTION,
  userMayUsePermission,
} from "@/lib/table-row-actions";
import { walletUserLabel } from "@/lib/wallet-row-helpers";

type Row = Record<string, unknown>;

type WarehouseDetail = {
  id: number;
  code: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  status: string;
  notes?: string | null;
  itemCount: number;
  bikeCount: number;
  batteryCount: number;
};

type InventoryItem = {
  id: number;
  kind: "bike" | "battery";
  receivedAt: string;
  notes?: string | null;
  bike?: Row | null;
  battery?: Row | null;
};

type Movement = {
  id: number;
  kind: string;
  details?: string | null;
  createdAt: string;
  bikeId?: number | null;
  batteryId?: number | null;
  /** Set on the `issue_to_owner` movement written by a sale's handover. */
  saleId?: number | null;
  bikePlate?: string | null;
  batterySerial?: string | null;
  actor?: Row | null;
};

type Tab = "stock" | "movements";

type WarehouseDetailPanelProps = {
  warehouseId: number;
  pathPrefix: string;
  permissions: readonly string[];
  onForbidden?: () => void;
};

const ISSUE_MODE_BY_ACTION: Partial<Record<string, InventoryIssueTarget["mode"]>> = {
  [TABLE_ROW_ACTION_IDS.sellInventoryBike]: "sell-bike",
  [TABLE_ROW_ACTION_IDS.issueInventoryBatteryStation]: "battery-station",
  [TABLE_ROW_ACTION_IDS.issueInventoryBatteryBike]: "battery-bike",
};

const MOVEMENT_KIND_LABELS: Record<string, string> = {
  receive: "Received",
  issue_to_owner: "Issued to owner",
  issue_to_station: "Issued to station",
  issue_to_bike: "Issued to bike",
  return_to_stock: "Returned to stock",
  adjust: "Adjusted",
  transfer: "Transfer",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
}

function str(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

/** `transfer_out:WH-0002 note` → `To WH-0002 · note`; other details pass through. */
function movementDetailsLabel(details: string | null | undefined): string {
  if (!details) {
    return "—";
  }
  const match = /^transfer_(in|out):(\S+)\s*(.*)$/.exec(details);
  if (!match) {
    return details.replace(/_/g, " ");
  }
  const [, direction, code, note] = match;
  const base = direction === "out" ? `To ${code}` : `From ${code}`;
  return note ? `${base} · ${note}` : base;
}

function itemLabel(item: InventoryItem): string {
  if (item.kind === "bike") {
    const plate = str(item.bike?.plateNumber).trim();
    return plate ? `Bike ${plate}` : `Bike (item #${item.id})`;
  }
  const serial = str(item.battery?.serialNumber).trim();
  return serial ? `Battery ${serial}` : `Battery (item #${item.id})`;
}

export function WarehouseDetailPanel({ warehouseId, pathPrefix, permissions, onForbidden }: WarehouseDetailPanelProps) {
  const t = useT();
  const { notify } = useToast();
  const [warehouse, setWarehouse] = useState<WarehouseDetail | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<Tab>("stock");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [receiveKind, setReceiveKind] = useState<"bike" | "battery" | null>(null);
  const [transferItems, setTransferItems] = useState<TransferInventoryItem[] | null>(null);
  const [issueTarget, setIssueTarget] = useState<InventoryIssueTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditResourceTarget | null>(null);

  const canWriteInventory = userMayUsePermission(permissions, PERMISSIONS.inventory.write);
  const canEditWarehouse = userMayUsePermission(permissions, PERMISSIONS.warehouses.write);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [whRes, itemsRes, movesRes] = await Promise.all([
          authFetch(`/warehouses/${warehouseId}`),
          authFetch(`/inventory?warehouseId=${warehouseId}`),
          authFetch(`/warehouses/${warehouseId}/movements`),
        ]);
        if ([whRes, itemsRes, movesRes].some((r) => r.status === 401 || r.status === 403)) {
          onForbidden?.();
          return;
        }
        for (const res of [whRes, itemsRes, movesRes]) {
          if (!res.ok) {
            throw new Error(await userMessageFromResponse("load", res));
          }
        }
        const [wh, stock, moves] = await Promise.all([whRes.json(), itemsRes.json(), movesRes.json()]);
        if (!active) {
          return;
        }
        setWarehouse(wh as WarehouseDetail);
        setItems(Array.isArray(stock) ? (stock as InventoryItem[]) : []);
        setMovements(Array.isArray(moves) ? (moves as Movement[]) : []);
        setSelected(new Set());
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [warehouseId, reloadKey, onForbidden]);

  const issueDefs = useMemo(
    () =>
      localizeRowActions(TABLE_ROW_ACTIONS_BY_SECTION.inventory, t, "inventory").filter(
        (def) => ISSUE_MODE_BY_ACTION[def.id] && userMayUsePermission(permissions, def.permission),
      ),
    [permissions, t],
  );

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const toggleSelected = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const rowMenu = useCallback(
    (row: Row) => {
      const item = itemById.get(row.id as number);
      if (!item) {
        return null;
      }
      const raw: Row = { ...row, kind: item.kind, battery: item.battery, status: row.status };
      const menu: TableRowMenuItem[] = issueDefs
        .filter((def) => !def.visibleForRow || def.visibleForRow(raw))
        .map((def) => ({
          id: def.id,
          label: def.label,
          onSelect: () =>
            setIssueTarget({
              inventoryId: item.id,
              mode: ISSUE_MODE_BY_ACTION[def.id]!,
              label: itemLabel(item),
              bikeId: item.bike?.id != null ? Number(item.bike.id) : undefined,
            }),
        }));
      if (canWriteInventory) {
        menu.push({
          id: "transfer",
          label: "Transfer…",
          onSelect: () => setTransferItems([{ id: item.id, label: itemLabel(item) }]),
        });
      }
      return menu.length ? <TableRowActionsMenu items={menu} /> : null;
    },
    [canWriteInventory, issueDefs, itemById],
  );

  const selectColumn: Column<Row> | null = canWriteInventory
    ? {
        key: "select",
        header: "",
        render: (row) => (
          <input
            type="checkbox"
            aria-label={`Select ${str(row.label)}`}
            checked={selected.has(row.id as number)}
            onChange={() => toggleSelected(row.id as number)}
            onClick={(event) => event.stopPropagation()}
          />
        ),
      }
    : null;

  const actionsColumn: Column<Row> = {
    key: "actions",
    header: "",
    align: "right",
    render: (row) => rowMenu(row),
  };

  const bikeRows = useMemo(
    () =>
      items
        .filter((item) => item.kind === "bike")
        .map((item) => ({
          id: item.id,
          label: itemLabel(item),
          plate: str(item.bike?.plateNumber) || "—",
          serial: str(item.bike?.serialNumber) || "—",
          model: str(item.bike?.model) || "—",
          status: str(item.bike?.status) || "—",
          received: formatDate(item.receivedAt),
          receivedSort: item.receivedAt,
        })),
    [items],
  );

  const batteryRows = useMemo(
    () =>
      items
        .filter((item) => item.kind === "battery")
        .map((item) => ({
          id: item.id,
          label: itemLabel(item),
          serial: str(item.battery?.serialNumber) || "—",
          status: str(item.battery?.status) || "—",
          soc: item.battery?.soc,
          soh: item.battery?.soh,
          model: str(item.battery?.model) || "—",
          received: formatDate(item.receivedAt),
          receivedSort: item.receivedAt,
        })),
    [items],
  );

  const movementRows = useMemo(
    () =>
      movements.map((m) => ({
        id: m.id,
        kind: m.kind,
        kindLabel: `${MOVEMENT_KIND_LABELS[m.kind] ?? m.kind}${m.saleId != null ? ` (sale #${m.saleId})` : ""}`,
        item: m.bikeId != null
          ? `Bike ${m.bikePlate ?? `#${m.bikeId}`}`
          : m.batteryId != null
            ? `Battery ${m.batterySerial ?? `#${m.batteryId}`}`
            : "—",
        actor: m.actor ? walletUserLabel(m.actor) : "—",
        details: movementDetailsLabel(m.details),
        when: formatDate(m.createdAt),
        whenSort: m.createdAt,
      })),
    [movements],
  );

  const receivedColumn: Column<Row> = {
    key: "received",
    header: "Received",
    sortValue: (row) => str(row.receivedSort),
    render: (row) => str(row.received),
  };

  const bikeColumns: Column<Row>[] = [
    ...(selectColumn ? [selectColumn] : []),
    { key: "plate", header: "Plate", sortValue: (row) => str(row.plate), render: (row) => str(row.plate) },
    { key: "serial", header: "Serial", sortValue: (row) => str(row.serial), render: (row) => str(row.serial) },
    { key: "model", header: "Model", sortValue: (row) => str(row.model), render: (row) => str(row.model) },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => str(row.status),
      render: (row) => <Badge status={str(row.status)} />,
    },
    receivedColumn,
    actionsColumn,
  ];

  const batteryColumns: Column<Row>[] = [
    ...(selectColumn ? [selectColumn] : []),
    { key: "serial", header: "Serial", sortValue: (row) => str(row.serial), render: (row) => str(row.serial) },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => str(row.status),
      render: (row) => <Badge status={str(row.status)} />,
    },
    {
      key: "soc",
      header: "SOC",
      sortValue: (row) => Number(row.soc ?? 0),
      render: (row) => (row.soc != null ? `${str(row.soc)}%` : "—"),
    },
    {
      key: "soh",
      header: "SOH",
      sortValue: (row) => Number(row.soh ?? 0),
      render: (row) => (row.soh != null ? `${str(row.soh)}%` : "—"),
    },
    { key: "model", header: "Model", sortValue: (row) => str(row.model), render: (row) => str(row.model) },
    receivedColumn,
    actionsColumn,
  ];

  const movementColumns: Column<Row>[] = [
    { key: "when", header: "When", sortValue: (row) => str(row.whenSort), render: (row) => str(row.when) },
    {
      key: "kind",
      header: "Type",
      sortValue: (row) => str(row.kindLabel),
      searchValue: (row) => `${str(row.kind)} ${str(row.kindLabel)}`,
      render: (row) => str(row.kindLabel),
    },
    { key: "item", header: "Item", sortValue: (row) => str(row.item), render: (row) => str(row.item) },
    { key: "actor", header: "By", sortValue: (row) => str(row.actor), render: (row) => str(row.actor) },
    { key: "details", header: "Details", render: (row) => str(row.details) },
  ];

  const batteryFilters = useMemo(() => buildStationDetailBatteryFilters(batteryRows), [batteryRows]);
  const movementFilters = useMemo(() => buildWarehouseDetailMovementFilters(movementRows), [movementRows]);

  const selectedItems = useMemo(
    () =>
      [...selected].flatMap((id) => {
        const item = itemById.get(id);
        return item ? [{ id, label: itemLabel(item) }] : [];
      }),
    [itemById, selected],
  );

  const inactive = warehouse?.status !== "active";
  const title = warehouse ? `${warehouse.code} — ${warehouse.name}` : `Warehouse #${warehouseId}`;

  const openEdit = () => {
    if (!warehouse) {
      return;
    }
    const row = warehouse as unknown as Row;
    const fields = getLocalizedResourceUpdateFields("warehouses", t, row);
    if (fields?.length) {
      setEditTarget({ section: "warehouses", id: warehouse.id, row, fields });
    }
  };

  const transferToolbar =
    canWriteInventory && selectedItems.length > 0 ? (
      <button type="button" className="btn" onClick={() => setTransferItems(selectedItems)}>
        Transfer selected ({selectedItems.length})
      </button>
    ) : null;

  return (
    <article className="card panel station-detail-panel warehouse-detail-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {warehouse ? (
            <p className="sub">
              <Badge status={warehouse.status} />
              {warehouse.address ? ` · ${warehouse.address}` : ""}
              {warehouse.phone ? ` · ${warehouse.phone}` : ""}
            </p>
          ) : null}
        </div>
        <div className="panel-head-actions">
          {canWriteInventory ? (
            <>
              <button
                type="button"
                className="btn primary"
                disabled={!warehouse || inactive}
                title={inactive ? "Inactive warehouses cannot receive stock" : undefined}
                onClick={() => setReceiveKind("bike")}
              >
                Receive bike
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={!warehouse || inactive}
                title={inactive ? "Inactive warehouses cannot receive stock" : undefined}
                onClick={() => setReceiveKind("battery")}
              >
                Receive battery
              </button>
            </>
          ) : null}
          {canEditWarehouse ? (
            <button type="button" className="btn" disabled={!warehouse} onClick={openEdit}>
              {t("actions.row.edit")}
            </button>
          ) : null}
          <Link className="btn ghost" href={sectionHref(pathPrefix, "warehouses")}>
            Back to warehouses
          </Link>
        </div>
      </div>

      {error ? <p className="resource-error">{error}</p> : null}

      <section className="stats">
        <article className="card stat">
          <span>Bikes in stock</span>
          <strong>{warehouse ? warehouse.bikeCount.toLocaleString() : "—"}</strong>
        </article>
        <article className="card stat">
          <span>Batteries in stock</span>
          <strong>{warehouse ? warehouse.batteryCount.toLocaleString() : "—"}</strong>
        </article>
        <article className="card stat">
          <span>Total items</span>
          <strong>{warehouse ? warehouse.itemCount.toLocaleString() : "—"}</strong>
        </article>
      </section>

      {warehouse?.notes ? <p className="sub">{warehouse.notes}</p> : null}

      <div className="drawer-tabs" role="tablist" aria-label="Warehouse views">
        {(
          [
            { id: "stock", label: `Stock (${items.length})` },
            { id: "movements", label: `Movements (${movements.length})` },
          ] as const
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={tab === option.id}
            className={tab === option.id ? "drawer-tab drawer-tab-active" : "drawer-tab"}
            onClick={() => setTab(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {tab === "stock" ? (
        <>
          <section className="station-detail-section" aria-labelledby="warehouse-bikes-heading">
            <h3 id="warehouse-bikes-heading">Bikes</h3>
            <DataTable
              className="data-table-panel"
              columns={bikeColumns}
              rows={bikeRows}
              loading={loading}
              rowKey={(row) => String(row.id)}
              empty={error ? "Unable to load stock." : "No bikes in this warehouse."}
              searchPlaceholder="Search bikes…"
              sortOptions={sortOptionsFromColumns(bikeColumns.filter((c) => c.sortValue))}
              defaultSortKey="received"
              defaultSortDirection="desc"
              toolbarActions={transferToolbar}
            />
          </section>

          <section className="station-detail-section" aria-labelledby="warehouse-batteries-heading">
            <h3 id="warehouse-batteries-heading">Batteries</h3>
            <DataTable
              className="data-table-panel"
              columns={batteryColumns}
              rows={batteryRows}
              loading={loading}
              rowKey={(row) => String(row.id)}
              empty={error ? "Unable to load stock." : "No batteries in this warehouse."}
              searchPlaceholder="Search batteries…"
              selectFilters={batteryFilters}
              sortOptions={sortOptionsFromColumns(batteryColumns.filter((c) => c.sortValue))}
              defaultSortKey="received"
              defaultSortDirection="desc"
              toolbarActions={transferToolbar}
            />
          </section>
        </>
      ) : (
        <section className="station-detail-section" aria-labelledby="warehouse-movements-heading">
          <h3 id="warehouse-movements-heading">Movement history</h3>
          <DataTable
            className="data-table-panel"
            columns={movementColumns}
            rows={movementRows}
            loading={loading}
            rowKey={(row) => String(row.id)}
            empty={error ? "Unable to load movements." : "No movements recorded for this warehouse yet."}
            searchPlaceholder="Search movements…"
            selectFilters={movementFilters}
            sortOptions={sortOptionsFromColumns(movementColumns.filter((c) => c.sortValue))}
            defaultSortKey="when"
            defaultSortDirection="desc"
          />
        </section>
      )}

      <CreateResourceModal
        open={receiveKind !== null}
        section="inventory"
        inventoryDefaults={{ warehouseId, kind: receiveKind ?? "bike" }}
        onClose={() => setReceiveKind(null)}
        onCreated={() => {
          setReceiveKind(null);
          reload();
          notify({ title: t("toast.created"), message: "Stock received into this warehouse.", tone: "success" });
        }}
        onError={(message) => notify({ title: t("toast.createFailed"), message, tone: "error" })}
      />

      <TransferInventoryModal
        open={transferItems !== null}
        fromWarehouseId={warehouseId}
        items={transferItems ?? []}
        onClose={() => setTransferItems(null)}
        onSaved={(count, destination) => {
          reload();
          notify({
            title: "Stock transferred",
            message: `${count} item${count === 1 ? "" : "s"} moved to ${destination}.`,
            tone: "success",
          });
        }}
      />

      <CreateSaleModal
        open={issueTarget?.mode === "sell-bike"}
        initialBikeId={issueTarget?.bikeId ?? null}
        onClose={() => setIssueTarget(null)}
        onCreated={(sale) => {
          setIssueTarget(null);
          reload();
          notify({ title: t("sales.toast.created", { saleNumber: sale.saleNumber }), message: "", tone: "success" });
        }}
        onError={(message) => notify({ title: t("sales.toast.failed"), message, tone: "error" })}
      />

      <IssueInventoryModal
        open={issueTarget !== null && issueTarget.mode !== "sell-bike"}
        target={issueTarget}
        onClose={() => setIssueTarget(null)}
        onSaved={() => {
          setIssueTarget(null);
          reload();
          notify({ title: t("toast.assignmentSaved"), message: t("toast.assignmentSavedMessage"), tone: "success" });
        }}
        onError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
      />

      <EditResourceModal
        open={editTarget !== null}
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={() => {
          setEditTarget(null);
          reload();
        }}
        onError={(message) => notify({ title: t("toast.createFailed"), message, tone: "error" })}
      />
    </article>
  );
}
