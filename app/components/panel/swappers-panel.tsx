"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { authFetch } from "@/lib/auth";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { formatTableDateTime } from "@/lib/format-datetime";
import { stationDetailHref } from "@/lib/nav-path";
import { PERMISSIONS } from "@/lib/permission-strings";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { userDisplayName } from "@/lib/user-display";
import { useT } from "@/app/components/misc/locale";
import { DataTable, type Column, type DataTableSelectFilter } from "@/app/components/table/data-table";
import { TableRowActionsMenu, type TableRowMenuItem } from "@/app/components/table/table-row-actions-menu";
import {
  AssignSwapperStationModal,
  type SwapperAssignTarget,
} from "@/app/components/modal/assign-swapper-station-modal";

type SwapStats = {
  total: number;
  completed: number;
  completedLast30Days: number;
  inProgress: number;
  failed: number;
  lastSwapAt: string | null;
};

type SwapperRow = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  type: string;
  isActive: boolean;
  erasedAt?: string | null;
  stationId?: number | null;
  assignedStation: { id: number; code: string; name: string } | null;
  swapStats: SwapStats;
};

type SwappersPanelProps = {
  pathPrefix: string;
  permissions: readonly string[];
  onForbidden?: () => void;
  onAssignSuccess?: () => void;
  onAssignError?: (message: string) => void;
};

const UNASSIGNED = "__unassigned";

function stationLabel(station: { code: string; name: string }): string {
  return `${station.code} — ${station.name}`;
}

export function SwappersPanel({
  pathPrefix,
  permissions,
  onForbidden,
  onAssignSuccess,
  onAssignError,
}: SwappersPanelProps) {
  const t = useT();
  const router = useRouter();
  const [rows, setRows] = useState<SwapperRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<SwapperAssignTarget | null>(null);
  const canAssign = userMayUsePermission(permissions, PERMISSIONS.users.write);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch("/users/swappers");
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
      setRows(Array.isArray(data) ? (data as SwapperRow[]) : []);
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

  const unassign = useCallback(
    async (row: SwapperRow) => {
      if (!row.assignedStation) {
        return;
      }
      const confirmed = window.confirm(
        t("swappers.confirmUnassign", {
          name: userDisplayName(row),
          station: stationLabel(row.assignedStation),
        }),
      );
      if (!confirmed) {
        return;
      }
      try {
        const response = await authFetch(`/users/${row.id}`, {
          method: "PATCH",
          body: JSON.stringify({ stationId: null }),
        });
        if (!response.ok) {
          onAssignError?.(await userMessageFromResponse("create", response));
          return;
        }
        onAssignSuccess?.();
        await load();
      } catch {
        onAssignError?.(userMessageForNetwork("create"));
      }
    },
    [load, onAssignError, onAssignSuccess, t],
  );

  const menuItems = useCallback(
    (row: SwapperRow): TableRowMenuItem[] => {
      const items: TableRowMenuItem[] = [];
      const station = row.assignedStation;
      if (canAssign && row.isActive) {
        items.push({
          id: station ? "reassign" : "assign",
          label: station ? t("swappers.action.reassign") : t("swappers.action.assign"),
          onSelect: () => setAssignTarget({ ...row, stationId: station?.id ?? null }),
        });
        if (station) {
          items.push({
            id: "unassign",
            label: t("swappers.action.unassign"),
            onSelect: () => void unassign(row),
          });
        }
      }
      if (station) {
        items.push({
          id: "open-station",
          label: t("swappers.action.openStation"),
          onSelect: () => router.push(stationDetailHref(pathPrefix, station.id)),
        });
      }
      return items;
    },
    [canAssign, pathPrefix, router, t, unassign],
  );

  const columns = useMemo((): Column<SwapperRow>[] => {
    const count = (key: string, header: string, value: (row: SwapperRow) => number): Column<SwapperRow> => ({
      key,
      header,
      align: "right",
      sortable: true,
      sortValue: value,
      render: (row) => value(row).toLocaleString(),
    });

    return [
      {
        key: "swapper",
        header: t("swappers.col.swapper"),
        sortable: true,
        sortValue: (row) => userDisplayName(row),
        searchValue: (row) => [userDisplayName(row), row.username].join(" "),
        render: (row) => (
          <span className="erasure-user-cell">
            <strong>{userDisplayName(row)}</strong>
            <span className="erasure-user-meta">@{row.username}</span>
          </span>
        ),
      },
      {
        key: "contact",
        header: t("swappers.col.contact"),
        searchValue: (row) => [row.phone ?? "", row.email].join(" "),
        render: (row) => row.phone || row.email || "—",
      },
      {
        key: "station",
        header: t("swappers.col.station"),
        sortable: true,
        sortValue: (row) => (row.assignedStation ? stationLabel(row.assignedStation) : ""),
        searchValue: (row) => (row.assignedStation ? stationLabel(row.assignedStation) : ""),
        render: (row) =>
          row.assignedStation ? (
            <Link href={stationDetailHref(pathPrefix, row.assignedStation.id)}>
              {stationLabel(row.assignedStation)}
            </Link>
          ) : (
            <span className="badge muted">{t("swappers.unassigned")}</span>
          ),
      },
      count("completed", t("swappers.col.completed"), (row) => row.swapStats.completed),
      count("last30", t("swappers.col.last30"), (row) => row.swapStats.completedLast30Days),
      count("inProgress", t("swappers.col.inProgress"), (row) => row.swapStats.inProgress),
      count("failed", t("swappers.col.failed"), (row) => row.swapStats.failed),
      {
        key: "lastSwap",
        header: t("swappers.col.lastSwap"),
        sortable: true,
        sortValue: (row) => (row.swapStats.lastSwapAt ? new Date(row.swapStats.lastSwapAt).getTime() : 0),
        render: (row) => formatTableDateTime(row.swapStats.lastSwapAt) ?? "—",
      },
      {
        key: "status",
        header: t("swappers.col.status"),
        sortable: true,
        sortValue: (row) => (row.isActive ? 1 : 0),
        render: (row) =>
          row.isActive ? (
            <span className="badge charge">{t("swappers.active")}</span>
          ) : (
            <span className="badge muted">{t("swappers.inactive")}</span>
          ),
      },
      {
        key: "actions",
        header: t("swappers.col.actions"),
        render: (row) => {
          const items = menuItems(row);
          return items.length > 0 ? (
            <div className="table-actions-cell">
              <TableRowActionsMenu items={items} />
            </div>
          ) : null;
        },
      },
    ];
  }, [menuItems, pathPrefix, t]);

  const filters = useMemo((): DataTableSelectFilter<SwapperRow>[] => {
    const stations = new Map<number, string>();
    for (const row of rows) {
      if (row.assignedStation) {
        stations.set(row.assignedStation.id, stationLabel(row.assignedStation));
      }
    }
    const stationOptions = [...stations.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([id, label]) => ({ value: String(id), label }));

    return [
      {
        id: "station",
        label: t("swappers.filter.station"),
        defaultValue: "",
        options: [
          { value: "", label: t("swappers.filter.all") },
          { value: UNASSIGNED, label: t("swappers.unassigned") },
          ...stationOptions,
        ],
        match: (row, value) => {
          if (!value) {
            return true;
          }
          if (value === UNASSIGNED) {
            return row.assignedStation == null;
          }
          return String(row.assignedStation?.id ?? "") === value;
        },
      },
      {
        id: "status",
        label: t("swappers.filter.status"),
        defaultValue: "",
        options: [
          { value: "", label: t("swappers.filter.all") },
          { value: "active", label: t("swappers.active") },
          { value: "inactive", label: t("swappers.inactive") },
        ],
        match: (row, value) => !value || (value === "active") === row.isActive,
      },
    ];
  }, [rows, t]);

  const assigned = rows.filter((row) => row.assignedStation != null).length;

  return (
    <article className="card panel">
      <div className="panel-head">
        <div>
          <p className="sub">
            {t("swappers.summary", {
              total: rows.length,
              assigned,
              unassigned: rows.length - assigned,
            })}
          </p>
        </div>
      </div>

      {error ? <p className="resource-error">{error}</p> : null}

      <DataTable
        className="data-table-panel"
        columns={columns}
        rows={rows}
        loading={loading}
        rowKey={(row) => row.id}
        empty={error ? t("swappers.loadFailed") : t("swappers.empty")}
        searchPlaceholder={t("swappers.searchPlaceholder")}
        selectFilters={filters}
        sortOptions={columns
          .filter((column) => column.sortable)
          .map((column) => ({ key: column.key, label: column.header }))}
        defaultSortKey="completed"
        defaultSortDirection="desc"
      />

      <AssignSwapperStationModal
        open={assignTarget !== null}
        user={assignTarget}
        onClose={() => setAssignTarget(null)}
        onSaved={() => {
          onAssignSuccess?.();
          void load();
        }}
        onError={onAssignError}
      />
    </article>
  );
}
