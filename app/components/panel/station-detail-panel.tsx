"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale } from "@/app/components/misc/locale";
import { useToast } from "@/app/components/misc/toast";
import { Badge } from "@/app/components/badge/badge";
import {
  AssignStationSwapperModal,
  type StationSwapperAssignTarget,
} from "@/app/components/modal/assign-station-swapper-modal";
import { useConfirm } from "@/app/components/modal/confirm-dialog";
import { EditResourceModal, type EditResourceTarget } from "@/app/components/modal/edit-resource-modal";
import { RecordDetailModal } from "@/app/components/modal/record-detail-modal";
import { ReverseSwapModal, type ReverseSwapTarget } from "@/app/components/modal/reverse-swap-modal";
import {
  UnassignSwapperModal,
  type UnassignSwapperTarget,
} from "@/app/components/modal/unassign-swapper-modal";
import { DataTable, type Column } from "@/app/components/table/data-table";
import { TableRowActionsMenu, type TableRowMenuItem } from "@/app/components/table/table-row-actions-menu";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { DEFAULT_CURRENCY } from "@/lib/default-currency";
import { sectionHref } from "@/lib/nav-path";
import { PERMISSIONS } from "@/lib/permission-strings";
import { buildResourceDetailPayload, type ResourceDetailPayload } from "@/lib/resource-detail";
import { getLocalizedResourceUpdateFields } from "@/lib/resource-update-fields";
import {
  buildStationDetailBatteryFilters,
  buildStationDetailOperatorFilters,
  buildStationDetailSwapFilters,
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

type StationOperator = {
  id: number;
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  type?: string;
  isActive?: boolean;
};

type StationBattery = {
  id: number;
  serialNumber: string;
  status: string;
  soc?: number;
  soh?: number;
  voltage?: number | null;
  cycleCount?: number;
};

type StationSwap = {
  id: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
  fee?: string | number;
  user?: Row | null;
  bike?: Row | null;
};

type StationDetail = {
  id: number;
  code: string;
  name: string;
  address?: string | null;
  status: string;
  model?: string | null;
  photo?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  operators?: StationOperator[];
  batteries?: StationBattery[];
  transactions?: StationSwap[];
};

type Tab = "batteries" | "operators" | "swaps";

/** Section anchor per tab; `#station-<tab>` links open that tab and scroll to it. */
const TAB_ANCHORS: Record<Tab, string> = {
  batteries: "station-batteries",
  operators: "station-operators",
  swaps: "station-swaps",
};

const TAB_BY_HASH: Record<string, Tab> = {
  "station-batteries": "batteries",
  "station-operators": "operators",
  "station-swaps": "swaps",
  // Older links from the stations list.
  "station-batteries-heading": "batteries",
  "station-swaps-heading": "swaps",
};

type StationDetailPanelProps = {
  stationId: number;
  pathPrefix: string;
  permissions: readonly string[];
  onForbidden?: () => void;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" });
}

function str(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

/** Plain-text cell formatter for the record detail drawer. */
function detailCell(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "object") {
    const record = value as Row;
    return str(record.name ?? record.code ?? record.serialNumber ?? record.plateNumber ?? record.id ?? "—");
  }
  return String(value);
}

function formatFee(fee: unknown): string {
  return fee != null && fee !== "" ? `${Number(fee).toLocaleString()} ${DEFAULT_CURRENCY}` : "—";
}

export function StationDetailPanel({ stationId, pathPrefix, permissions, onForbidden }: StationDetailPanelProps) {
  const { t, locale } = useLocale();
  const { notify } = useToast();
  const [confirm, confirmElement] = useConfirm();
  const [station, setStation] = useState<StationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<Tab>("batteries");
  const [detail, setDetail] = useState<ResourceDetailPayload | null>(null);
  const [editTarget, setEditTarget] = useState<EditResourceTarget | null>(null);
  const [assignTarget, setAssignTarget] = useState<StationSwapperAssignTarget | null>(null);
  const [unassignTarget, setUnassignTarget] = useState<UnassignSwapperTarget | null>(null);
  const [reverseTarget, setReverseTarget] = useState<ReverseSwapTarget | null>(null);

  const canEditStation = userMayUsePermission(permissions, PERMISSIONS.stations.write);
  const canManageUsers = userMayUsePermission(permissions, PERMISSIONS.users.write);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const pendingHashScroll = useRef(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await authFetch(`/stations/${stationId}`);

        if (response.status === 401 || response.status === 403) {
          onForbidden?.();
          return;
        }

        if (!response.ok) {
          throw new Error(await userMessageFromResponse("load", response));
        }

        const body = (await response.json()) as StationDetail;
        if (active) {
          setStation(body);
        }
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
  }, [stationId, reloadKey, onForbidden]);

  // A `#station-<tab>` link opens that tab, then scrolls to it once (after the first load).
  useEffect(() => {
    if (loading || !pendingHashScroll.current || typeof window === "undefined") {
      return;
    }
    const hashTab = TAB_BY_HASH[window.location.hash.replace(/^#/, "")];
    if (!hashTab) {
      pendingHashScroll.current = false;
      return;
    }
    if (hashTab !== tab) {
      queueMicrotask(() => setTab(hashTab));
      return;
    }
    pendingHashScroll.current = false;
    document.getElementById(TAB_ANCHORS[tab])?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loading, tab]);

  const stationLabel = station ? `${station.code} — ${station.name}` : `Station #${stationId}`;

  const showDetail = useCallback(
    (section: "batteries" | "users" | "swaps", title: string, row: Row) => {
      setDetail(buildResourceDetailPayload(section, title, row, detailCell, t, locale));
    },
    [t, locale],
  );

  /** The station only returns a battery summary: fetch the full record for detail and edit. */
  const fetchBattery = useCallback(async (batteryId: number): Promise<Row | null> => {
    try {
      const response = await authFetch(`/batteries/${batteryId}`);
      if (!response.ok) {
        notify({ title: "Could not load battery", message: await userMessageFromResponse("load", response), tone: "error" });
        return null;
      }
      return (await response.json()) as Row;
    } catch {
      notify({ title: "Could not load battery", message: userMessageForNetwork("load"), tone: "error" });
      return null;
    }
  }, [notify]);

  const openBatteryDetail = useCallback(
    async (batteryId: number) => {
      const battery = await fetchBattery(batteryId);
      if (battery) {
        showDetail("batteries", "Battery", battery);
      }
    },
    [fetchBattery, showDetail],
  );

  const openBatteryEdit = useCallback(
    async (batteryId: number) => {
      const battery = await fetchBattery(batteryId);
      if (!battery) {
        return;
      }
      const fields = getLocalizedResourceUpdateFields("batteries", t, battery);
      if (fields?.length) {
        setEditTarget({ section: "batteries", id: batteryId, row: battery, fields });
      }
    },
    [fetchBattery, t],
  );

  const returnBatteryToInventory = useCallback(
    async (batteryId: number, serial: string) => {
      const ok = await confirm({
        title: "Send to inventory",
        message: `Return battery ${serial} from ${stationLabel} to warehouse stock?`,
        confirmLabel: "Send to inventory",
      });
      if (!ok) {
        return;
      }
      try {
        const response = await authFetch(`/inventory/return/battery/${batteryId}`, { method: "POST" });
        if (!response.ok) {
          notify({
            title: t("toast.createFailed"),
            message: await userMessageFromResponse("create", response),
            tone: "error",
          });
          return;
        }
        reload();
        notify({ title: "Battery returned", message: `${serial} is back in warehouse stock.`, tone: "success" });
      } catch {
        notify({ title: t("toast.createFailed"), message: userMessageForNetwork("create"), tone: "error" });
      }
    },
    [confirm, notify, reload, stationLabel, t],
  );

  const batteryDefs = useMemo(
    () =>
      localizeRowActions(TABLE_ROW_ACTIONS_BY_SECTION.batteries, t, "batteries").filter(
        (def) =>
          (def.id === TABLE_ROW_ACTION_IDS.sendBatteryToInventory || def.id === TABLE_ROW_ACTION_IDS.resourceEdit) &&
          userMayUsePermission(permissions, def.permission),
      ),
    [permissions, t],
  );

  const swapDefs = useMemo(
    () =>
      localizeRowActions(TABLE_ROW_ACTIONS_BY_SECTION.swaps, t, "swaps").filter(
        (def) => def.id === TABLE_ROW_ACTION_IDS.reverseSwap && userMayUsePermission(permissions, def.permission),
      ),
    [permissions, t],
  );

  // ---------- Rows ----------

  const batteryRows = useMemo(
    () =>
      (station?.batteries ?? []).map((battery) => ({
        id: battery.id,
        serial: battery.serialNumber,
        status: battery.status,
        soc: battery.soc,
        soh: battery.soh,
        voltage: battery.voltage,
        cycles: battery.cycleCount,
      })),
    [station?.batteries],
  );

  const operatorRows = useMemo(
    () =>
      (station?.operators ?? []).map((op) => ({
        id: op.id,
        name: [op.firstName, op.lastName].filter(Boolean).join(" ").trim() || walletUserLabel(op),
        username: op.username ? `@${op.username}` : "—",
        email: op.email || "—",
        phone: op.phone || "—",
        // "Yes"/"No" is what buildStationDetailOperatorFilters matches on.
        active: op.isActive === false ? "No" : "Yes",
      })),
    [station?.operators],
  );

  const swapRows = useMemo(
    () =>
      (station?.transactions ?? []).map((swap) => {
        const bikePlate = swap.bike ? str(swap.bike.plateNumber) : "";
        return {
          id: swap.id,
          rider: swap.user ? walletUserLabel(swap.user) : "—",
          bike: swap.bike ? bikePlate || `Bike #${str(swap.bike.id) || "—"}` : "—",
          status: swap.status,
          payment: swap.paymentStatus,
          fee: swap.fee,
          when: formatDate(swap.createdAt),
          whenSort: swap.createdAt,
        };
      }),
    [station?.transactions],
  );

  const operatorById = useMemo(() => new Map((station?.operators ?? []).map((op) => [op.id, op])), [station?.operators]);
  const swapById = useMemo(() => new Map((station?.transactions ?? []).map((s) => [s.id, s])), [station?.transactions]);

  // ---------- Row menus ----------

  const batteryMenu = useCallback(
    (row: Row) => {
      const id = row.id as number;
      const serial = str(row.serial);
      // Row actions' visibility rules expect the raw battery shape.
      const raw: Row = { id, status: row.status, stationId };
      const items: TableRowMenuItem[] = batteryDefs
        .filter((def) => !def.visibleForRow || def.visibleForRow(raw))
        .map((def) => ({
          id: def.id,
          label: def.label,
          onSelect: () =>
            def.id === TABLE_ROW_ACTION_IDS.sendBatteryToInventory
              ? void returnBatteryToInventory(id, serial)
              : void openBatteryEdit(id),
        }));
      return items.length ? <TableRowActionsMenu items={items} /> : null;
    },
    [batteryDefs, openBatteryEdit, returnBatteryToInventory, stationId],
  );

  const operatorMenu = useCallback(
    (row: Row) => {
      if (!canManageUsers) {
        return null;
      }
      return (
        <TableRowActionsMenu
          items={[
            {
              id: "unassign",
              label: t("swappers.action.unassign"),
              onSelect: () =>
                setUnassignTarget({ id: row.id as number, name: str(row.name), station: stationLabel }),
            },
          ]}
        />
      );
    },
    [canManageUsers, stationLabel, t],
  );

  const swapMenu = useCallback(
    (row: Row) => {
      const swap = swapById.get(row.id as number);
      if (!swap) {
        return null;
      }
      const items: TableRowMenuItem[] = swapDefs
        .filter((def) => !def.visibleForRow || def.visibleForRow(swap as unknown as Row))
        .map((def) => ({
          id: def.id,
          label: def.label,
          onSelect: () => setReverseTarget({ id: swap.id, fee: swap.fee }),
        }));
      return items.length ? <TableRowActionsMenu items={items} /> : null;
    },
    [swapDefs, swapById],
  );

  // ---------- Columns ----------

  const actionsColumn = (render: (row: Row) => ReactNode): Column<Row> => ({
    key: "actions",
    header: "",
    align: "right",
    render,
  });

  const batteryColumns: Column<Row>[] = [
    { key: "serial", header: "Serial", sortValue: (row) => str(row.serial), render: (row) => str(row.serial) || "—" },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => str(row.status),
      render: (row) => <Badge status={str(row.status) || "—"} />,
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
    {
      key: "voltage",
      header: "Voltage",
      sortValue: (row) => Number(row.voltage ?? 0),
      render: (row) => (row.voltage != null ? `${str(row.voltage)} V` : "—"),
    },
    {
      key: "cycles",
      header: "Cycles",
      sortValue: (row) => Number(row.cycles ?? 0),
      render: (row) => (row.cycles != null ? str(row.cycles) : "—"),
    },
    actionsColumn(batteryMenu),
  ];

  const operatorColumns: Column<Row>[] = [
    { key: "name", header: "Operator", sortValue: (row) => str(row.name), render: (row) => str(row.name) || "—" },
    { key: "username", header: "Username", sortValue: (row) => str(row.username), render: (row) => str(row.username) },
    { key: "email", header: "Email", sortValue: (row) => str(row.email), render: (row) => str(row.email) },
    { key: "phone", header: "Phone", sortValue: (row) => str(row.phone), render: (row) => str(row.phone) },
    {
      key: "active",
      header: "Status",
      sortValue: (row) => str(row.active),
      render: (row) => <Badge status={row.active === "No" ? "inactive" : "active"} />,
    },
    actionsColumn(operatorMenu),
  ];

  const swapColumns: Column<Row>[] = [
    { key: "id", header: "Swap", sortValue: (row) => Number(row.id ?? 0), render: (row) => `#${str(row.id)}` },
    { key: "rider", header: "Rider", sortValue: (row) => str(row.rider), render: (row) => str(row.rider) },
    { key: "bike", header: "Bike", sortValue: (row) => str(row.bike), render: (row) => str(row.bike) },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => str(row.status),
      render: (row) => <Badge status={str(row.status) || "—"} />,
    },
    {
      key: "payment",
      header: "Payment",
      sortValue: (row) => str(row.payment),
      render: (row) => <Badge status={str(row.payment) || "—"} />,
    },
    {
      key: "fee",
      header: "Fee",
      align: "right",
      sortValue: (row) => Number(row.fee ?? 0),
      render: (row) => formatFee(row.fee),
    },
    { key: "when", header: "When", sortValue: (row) => str(row.whenSort), render: (row) => str(row.when) },
    actionsColumn(swapMenu),
  ];

  const batteryFilters = useMemo(() => buildStationDetailBatteryFilters(batteryRows), [batteryRows]);
  const operatorFilters = useMemo(() => buildStationDetailOperatorFilters(), []);
  const swapFilters = useMemo(() => buildStationDetailSwapFilters(swapRows), [swapRows]);

  // ---------- Header ----------

  const availableCount = batteryRows.filter((row) => row.status === "available").length;
  const completedSwaps = swapRows.filter((row) => row.status === "completed").length;
  const hasCoords = station?.latitude != null && station?.longitude != null;

  const openEdit = () => {
    if (!station) {
      return;
    }
    const row = station as unknown as Row;
    const fields = getLocalizedResourceUpdateFields("stations", t, row);
    if (fields?.length) {
      setEditTarget({ section: "stations", id: station.id, row, fields });
    }
  };

  const stat = (label: string, value: number | null) => (
    <article className="card stat">
      <span>{label}</span>
      <strong>{station && value != null ? value.toLocaleString() : "—"}</strong>
    </article>
  );

  return (
    <article className="card panel station-detail-panel">
      <div className="panel-head">
        <div>
          <h2>{stationLabel}</h2>
          {station ? (
            <p className="sub">
              <Badge status={station.status} />
              {station.address ? ` · ${station.address}` : ""}
            </p>
          ) : null}
        </div>
        <div className="panel-head-actions">
          {canManageUsers ? (
            <button
              type="button"
              className="btn primary"
              disabled={!station}
              onClick={() => station && setAssignTarget({ id: station.id, code: station.code, name: station.name })}
            >
              {t("actions.row.assignStationSwapper")}
            </button>
          ) : null}
          {canEditStation ? (
            <button type="button" className="btn" disabled={!station} onClick={openEdit}>
              {t("actions.row.edit")}
            </button>
          ) : null}
          <Link className="btn ghost" href={sectionHref(pathPrefix, "stations")}>
            Back to stations
          </Link>
        </div>
      </div>

      {error ? <p className="resource-error">{error}</p> : null}

      <section className="stats">
        {stat("Batteries on site", batteryRows.length)}
        {stat("Available packs", availableCount)}
        {stat("Operators", operatorRows.length)}
        {stat("Completed swaps", completedSwaps)}
      </section>

      {station ? (
        <section className="card station-detail-info" aria-label="Station details">
          {station.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- served from API uploads
            <img src={station.photo} alt={`Photo of ${station.name}`} className="station-detail-photo" />
          ) : null}
          <dl>
            <div>
              <dt>Code</dt>
              <dd>{station.code}</dd>
            </div>
            <div>
              <dt>Model</dt>
              <dd>{station.model || "—"}</dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>{station.address || "—"}</dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>
                {hasCoords ? (
                  <a
                    href={`https://www.google.com/maps?q=${station.latitude},${station.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {station.latitude}, {station.longitude}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <div className="drawer-tabs" role="tablist" aria-label="Station views">
        {(
          [
            { id: "batteries", label: `Batteries (${batteryRows.length})` },
            { id: "operators", label: `Operators (${operatorRows.length})` },
            { id: "swaps", label: `Swaps (${swapRows.length})` },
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

      {tab === "batteries" ? (
        <section id={TAB_ANCHORS.batteries} className="station-detail-section" aria-label="Batteries at station">
          <DataTable
            className="data-table-panel"
            columns={batteryColumns}
            rows={batteryRows}
            loading={loading}
            rowKey={(row) => String(row.id)}
            onRowClick={(row) => void openBatteryDetail(row.id as number)}
            empty={error ? "Unable to load batteries." : "No batteries assigned to this station."}
            searchPlaceholder="Search packs…"
            selectFilters={batteryFilters}
            sortOptions={sortOptionsFromColumns(batteryColumns.filter((c) => c.sortValue))}
            defaultSortKey="serial"
          />
        </section>
      ) : null}

      {tab === "operators" ? (
        <section id={TAB_ANCHORS.operators} className="station-detail-section" aria-label="Assigned operators">
          <DataTable
            className="data-table-panel"
            columns={operatorColumns}
            rows={operatorRows}
            loading={loading}
            rowKey={(row) => String(row.id)}
            onRowClick={(row) => {
              const op = operatorById.get(row.id as number);
              if (op) {
                showDetail("users", "Operator", op as unknown as Row);
              }
            }}
            empty={error ? "Unable to load operators." : "No swap operators assigned yet."}
            searchPlaceholder="Search operators…"
            selectFilters={operatorFilters}
            sortOptions={sortOptionsFromColumns(operatorColumns.filter((c) => c.sortValue))}
            defaultSortKey="name"
            toolbarActions={
              canManageUsers && station ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setAssignTarget({ id: station.id, code: station.code, name: station.name })}
                >
                  {t("actions.row.assignStationSwapper")}
                </button>
              ) : null
            }
          />
        </section>
      ) : null}

      {tab === "swaps" ? (
        <section id={TAB_ANCHORS.swaps} className="station-detail-section" aria-label="Swap transactions">
          <DataTable
            className="data-table-panel"
            columns={swapColumns}
            rows={swapRows}
            loading={loading}
            rowKey={(row) => String(row.id)}
            onRowClick={(row) => {
              const swap = swapById.get(row.id as number);
              if (swap) {
                showDetail("swaps", "Swap", swap as unknown as Row);
              }
            }}
            empty={error ? "Unable to load transactions." : "No swaps recorded at this station yet."}
            searchPlaceholder="Search swaps…"
            selectFilters={swapFilters}
            sortOptions={sortOptionsFromColumns(swapColumns.filter((c) => c.sortValue))}
            defaultSortKey="when"
            defaultSortDirection="desc"
          />
        </section>
      ) : null}

      <RecordDetailModal
        open={detail !== null}
        payload={detail}
        permissions={permissions}
        onClose={() => setDetail(null)}
      />

      <EditResourceModal
        open={editTarget !== null}
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={() => {
          setEditTarget(null);
          reload();
          notify({ title: t("toast.recordUpdated"), message: t("toast.recordUpdatedMessage"), tone: "success" });
        }}
        onError={(message) => notify({ title: t("toast.updateFailed"), message, tone: "error" })}
      />

      <AssignStationSwapperModal
        open={assignTarget !== null}
        station={assignTarget}
        onClose={() => setAssignTarget(null)}
        onSaved={() => {
          reload();
          notify({ title: t("toast.assignmentSaved"), message: t("toast.assignmentSavedMessage"), tone: "success" });
        }}
        onError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
      />

      <UnassignSwapperModal
        target={unassignTarget}
        onClose={() => setUnassignTarget(null)}
        onUnassigned={() => {
          reload();
          notify({ title: t("toast.assignmentSaved"), message: "", tone: "success" });
        }}
        onError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
      />

      <ReverseSwapModal
        key={reverseTarget?.id ?? "none"}
        open={reverseTarget !== null}
        target={reverseTarget}
        onClose={() => setReverseTarget(null)}
        onReversed={() => {
          reload();
          notify({ title: "Swap reversed", message: "The captured fee was refunded.", tone: "success" });
        }}
        onError={(message) => notify({ title: t("toast.updateFailed"), message, tone: "error" })}
      />

      {confirmElement}
    </article>
  );
}
