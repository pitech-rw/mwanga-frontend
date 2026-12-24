"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getApiUrl } from "../../../lib/api";
import { userMessageForNetwork, userMessageFromResponse } from "../../../lib/api-errors";
import { authFetch, type AuthUser } from "../../../lib/auth";
import { isPaginatedApiPath, nextCursorFrom, pagedApiPath } from "../../../lib/pagination";
import type { Section } from "../../../lib/nav";
import { buildResourceDetailPayload, type ResourceDetailPayload } from "../../../lib/resource-detail";
import type { ResourceSection } from "../../../lib/resource-create-config";
import { roleOrUserTypeLabel } from "../../../lib/role-labels";
import { getLocalizedResourceUpdateFields, getResourceUpdateFields } from "../../../lib/resource-update-fields";
import { getUserUpdateFieldsForRow } from "../../../lib/user-update-fields";
import {
  walletBalanceNumber,
  walletCurrency,
  walletDeleteLabelFromRow,
  walletHolderCell,
  walletHolderSearchHaystack,
  walletLedgerTargetFromRow,
  companyAccountTransactionsHref,
  type AccountLedgerTarget,
  agentDirectoryLedgerTargetFromRow,
  agentDirectoryTopUpTargetFromRow,
  directoryFleetOwnerLabel,
  agentFloatTopUpTargetFromRow,
  type AgentWalletTopUpTarget,
} from "../../../lib/wallet-row-helpers";
import {
  getAvailableRowActions,
  TABLE_ROW_ACTION_IDS,
  userMayUsePermission,
  type TableRowActionDef,
} from "../../../lib/table-row-actions";
import { googleMapsSearchUrl } from "../../../lib/google-maps-url";
import { PERMISSIONS } from "../../../lib/permission-strings";
import {
  AttachBatteryBikeModal,
  type BatteryBikeAttachTarget,
} from "../modal/attach-battery-bike-modal";
import {
  AttachBikeBatteryModal,
  type BikeBatteryAttachTarget,
} from "../modal/attach-bike-battery-modal";
import {
  AttachBikeRiderModal,
  type BikeRiderAttachTarget,
} from "../modal/attach-bike-rider-modal";
import {
  AssignCardRiderModal,
  type CardRiderAssignTarget,
} from "../modal/assign-card-rider-modal";
import { AttachBatteryStationModal, type BatteryAttachTarget } from "../modal/attach-battery-station-modal";
import { IssueInventoryModal, type InventoryIssueTarget } from "../modal/issue-inventory-modal";
import { CreateSaleModal } from "../modal/create-sale-modal";
import { useConfirm } from "../modal/confirm-dialog";
import {
  AssociateOwnerRiderModal,
  type OwnerRiderAssociateTarget,
} from "../modal/associate-owner-rider-modal";
import {
  AssignRiderFleetOwnerModal,
  type RiderFleetOwnerAssignTarget,
} from "../modal/assign-rider-fleet-owner-modal";
import {
  AssignStationSwapperModal,
  type StationSwapperAssignTarget,
} from "../modal/assign-station-swapper-modal";
import { AssignSwapperStationModal, type SwapperAssignTarget } from "../modal/assign-swapper-station-modal";
import { Badge } from "../badge/badge";
import { CreateResourceButton } from "../button/create-resource-button";
import { DataTable, type Column } from "../table/data-table";
import { TableRowActionsMenu, type TableRowMenuItem } from "../table/table-row-actions-menu";
import { DeleteResourceModal } from "../modal/delete-resource-modal";
import { DeleteWalletModal } from "../modal/delete-wallet-modal";
import { ReverseSwapModal, type ReverseSwapTarget } from "../modal/reverse-swap-modal";
import { EditResourceModal, type EditResourceTarget } from "../modal/edit-resource-modal";
import { EditRolePermissionsModal, type RolePermissionsTarget } from "../modal/edit-role-permissions-modal";
import { AgentWalletTopUpModal } from "../modal/agent-wallet-top-up-modal";
import { WalletTopUpModal, type WalletTopUpTarget } from "../modal/wallet-top-up-modal";
import { WalletLedgerModal } from "../modal/wallet-ledger-modal";
import {
  buildResourceTableFilters,
  buildResourceTableSortOptions,
  resourceTableDefaultSortKey,
} from "../../../lib/resource-table-filters";
import { stationDetailHref, warehouseDetailHref } from "../../../lib/nav-path";
import { formatTableDateTime, isTableDateFieldKey } from "../../../lib/format-datetime";
import { translate, translateFieldKey, type TranslateFn } from "../../../lib/i18n/translate";
import { erasedUserLabel, isErasedUser } from "../../../lib/user-display";
import { localizeRowActions } from "../../../lib/table-row-actions";
import { directoryResourcesTargetFromRow, type DirectoryResourcesTarget } from "../../../lib/directory-resources";
import { localizedMenuItem } from "../../../lib/nav-i18n";
import { DirectoryResourcesModal } from "../modal/directory-resources-modal";
import { useLocale, useT } from "../misc/locale";
import { DEFAULT_CURRENCY } from "../../../lib/default-currency";

type Row = Record<string, unknown>;

const SKIP_KEYS = new Set([
  "passwordHash",
  "createdAt",
  "updatedAt",
  "transactions",
  "bikes",
  "cards",
  "ledgerEntries",
  "readings",
  "wallet",
  "owner",
  "portalUser",
  "user",
  "role",
  "currentBattery",
  "station",
  "battery",
  "swapTransaction",
  "user",
  "assignedStation",
  "stationId",
  "movements",
  "bikeId",
  "batteryId",
]);

function cellValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (Array.isArray(value)) {
    if (value.length > 0 && value.every((item) => typeof item === "string")) {
      return `${value.length} permission${value.length === 1 ? "" : "s"}`;
    }
    return value.map((item) => String(item)).join(", ");
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;

    if (typeof record.name === "string") {
      return record.name;
    }

    if (typeof record.fullName === "string") {
      return record.fullName;
    }

    if (typeof record.plateNumber === "string") {
      const serial = typeof record.serialNumber === "string" ? record.serialNumber : "";
      return serial ? `${record.plateNumber} · ${serial}` : record.plateNumber;
    }

    if (typeof record.serialNumber === "string") {
      return record.serialNumber;
    }

    return JSON.stringify(value);
  }

  return String(value);
}

function statusLike(key: string, value: unknown): boolean {
  if (typeof value !== "string") {
    return false;
  }

  return /status|state|online|kyc/i.test(key);
}

function addressCellDisplay(value: unknown): string {
  const text = cellValue(value);
  return text === "—" ? "" : text;
}

/** Table-friendly address line (first segment before comma, or trimmed). */
function shortStationAddress(value: unknown): string {
  const full = addressCellDisplay(value);
  if (!full) {
    return "";
  }
  const comma = full.indexOf(",");
  if (comma > 0) {
    return full.slice(0, comma).trim();
  }
  if (full.length <= 56) {
    return full;
  }
  return `${full.slice(0, 53).trimEnd()}…`;
}

function buildStationDataColumns(
  pathPrefix: string,
  locale: import("../../../lib/locale-storage").LocaleCode,
): Column<Row>[] {
  const renderAddress = (row: Row) => {
    const short = shortStationAddress(row.address);
    const full = addressCellDisplay(row.address);
    if (!short) {
      return "—";
    }
    const mapsHref = googleMapsSearchUrl(row);
    if (!mapsHref) {
      return (
        <span className="data-table-ellipsis-inner" title={full || short}>
          {short}
        </span>
      );
    }
    return (
      <a
        href={mapsHref}
        target="_blank"
        rel="noopener noreferrer"
        className="data-table-ellipsis-inner data-table-maps-link"
        title={full || short}
        onClick={(event) => event.stopPropagation()}
      >
        {short}
      </a>
    );
  };

  const renderCountLink = (row: Row, countKey: "batteryCount" | "transactionCount", hash: string) => {
    const id = row.id;
    const count = Number(row[countKey] ?? 0);
    if (typeof id !== "number") {
      return count.toLocaleString();
    }
    return (
      <Link
        href={`${stationDetailHref(pathPrefix, id)}${hash}`}
        className="data-table-maps-link"
        onClick={(event) => event.stopPropagation()}
      >
        {count.toLocaleString()}
      </Link>
    );
  };

  return [
    {
      key: "code",
      header: translateFieldKey(locale, "code"),
      sortValue: (row) => String(row.code ?? ""),
      searchValue: (row) => String(row.code ?? ""),
      render: (row) => cellValue(row.code),
    },
    {
      key: "name",
      header: translateFieldKey(locale, "name"),
      sortValue: (row) => String(row.name ?? ""),
      searchValue: (row) => String(row.name ?? ""),
      render: (row) => cellValue(row.name),
    },
    {
      key: "address",
      header: translateFieldKey(locale, "address"),
      cellClassName: "data-table-cell-ellipsis",
      sortValue: (row) => shortStationAddress(row.address),
      searchValue: (row) => addressCellDisplay(row.address),
      render: renderAddress,
    },
    {
      key: "batteryCount",
      header: "Batteries",
      align: "right",
      sortValue: (row) => Number(row.batteryCount ?? 0),
      searchValue: (row) => String(row.batteryCount ?? 0),
      render: (row) => renderCountLink(row, "batteryCount", "#station-batteries"),
    },
    {
      key: "transactionCount",
      header: "Transactions",
      align: "right",
      sortValue: (row) => Number(row.transactionCount ?? 0),
      searchValue: (row) => String(row.transactionCount ?? 0),
      render: (row) => renderCountLink(row, "transactionCount", "#station-swaps"),
    },
  ];
}

function buildWarehouseDataColumns(
  pathPrefix: string,
  locale: import("../../../lib/locale-storage").LocaleCode,
): Column<Row>[] {
  const countLink = (row: Row, key: "bikeCount" | "batteryCount") => {
    const id = row.id;
    const count = Number(row[key] ?? 0);
    if (typeof id !== "number") {
      return count.toLocaleString();
    }
    return (
      <Link
        href={warehouseDetailHref(pathPrefix, id)}
        className="data-table-maps-link"
        onClick={(event) => event.stopPropagation()}
      >
        {count.toLocaleString()}
      </Link>
    );
  };

  return [
    {
      key: "code",
      header: translateFieldKey(locale, "code"),
      sortValue: (row) => String(row.code ?? ""),
      searchValue: (row) => String(row.code ?? ""),
      render: (row) => cellValue(row.code),
    },
    {
      key: "name",
      header: translateFieldKey(locale, "name"),
      sortValue: (row) => String(row.name ?? ""),
      searchValue: (row) => String(row.name ?? ""),
      render: (row) => cellValue(row.name),
    },
    {
      key: "address",
      header: translateFieldKey(locale, "address"),
      cellClassName: "data-table-cell-ellipsis",
      sortValue: (row) => String(row.address ?? ""),
      searchValue: (row) => String(row.address ?? ""),
      render: (row) => cellValue(row.address),
    },
    {
      key: "status",
      header: translateFieldKey(locale, "status"),
      sortValue: (row) => String(row.status ?? ""),
      searchValue: (row) => String(row.status ?? ""),
      render: (row) => <Badge status={String(row.status ?? "—")} />,
    },
    {
      key: "bikeCount",
      header: "Bikes",
      align: "right",
      sortValue: (row) => Number(row.bikeCount ?? 0),
      render: (row) => countLink(row, "bikeCount"),
    },
    {
      key: "batteryCount",
      header: "Batteries",
      align: "right",
      sortValue: (row) => Number(row.batteryCount ?? 0),
      render: (row) => countLink(row, "batteryCount"),
    },
  ];
}

function resolvePublicAssetUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  if (url.startsWith("/")) {
    return `${getApiUrl()}${url}`;
  }
  return url;
}

function buildColumns(
  rows: Row[],
  locale: import("../../../lib/locale-storage").LocaleCode,
  section?: ResourceSection,
): Column<Row>[] {
  if (rows.length === 0) {
    return [
      {
        key: "id",
        header: "ID",
        sortValue: (row) => Number(row.id ?? 0),
        render: (row) => cellValue(row.id),
      },
    ];
  }

  const keys = Object.keys(rows[0]).filter((key) => !SKIP_KEYS.has(key) && typeof rows[0][key] !== "object");

  const preferred = ["id", "serialNumber", "plateNumber", "fullName", "name", "email", "username", "phone", "status", "type", "amount", "balance"];

  const ordered = [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))].slice(0, 6);

  return ordered.map((key) => ({
    key,
    header: translateFieldKey(locale, key),
    cellClassName: key === "address" ? "data-table-cell-ellipsis" : undefined,
    sortValue: (row) => {
      const value = row[key];
      return typeof value === "number" ? value : String(value ?? "");
    },
    searchValue: (row) => {
      if (key === "batteryPercentagePhotoUrl") {
        const v = row[key];
        return typeof v === "string" && v.trim() ? translate(locale, "actions.row.view") : "";
      }
      return cellValue(row[key]);
    },
    render: (row) => {
      const value = row[key];

      if (key === "batteryPercentagePhotoUrl") {
        const raw = typeof value === "string" ? value.trim() : "";
        if (!raw) {
          return "—";
        }
        const href = resolvePublicAssetUrl(raw);
        const label = translate(locale, "actions.row.view");
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="data-table-maps-link"
            title={href}
            onClick={(event) => event.stopPropagation()}
          >
            {label}
          </a>
        );
      }

      if (statusLike(key, value)) {
        return <Badge status={String(value)} />;
      }

      if (key === "address") {
        const full = addressCellDisplay(value);
        if (!full) {
          return "—";
        }
        const mapsHref = googleMapsSearchUrl(row);
        if (!mapsHref) {
          return (
            <span className="data-table-ellipsis-inner" title={full}>
              {full}
            </span>
          );
        }
        return (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="data-table-ellipsis-inner data-table-maps-link"
            title={full}
            onClick={(event) => event.stopPropagation()}
          >
            {full}
          </a>
        );
      }

      if (isTableDateFieldKey(key)) {
        const formatted = formatTableDateTime(value);
        if (formatted) {
          const title =
            value instanceof Date
              ? value.toLocaleString()
              : typeof value === "string"
                ? new Date(value).toLocaleString()
                : formatted;
          return (
            <span className="data-table-ellipsis-inner" title={title}>
              {formatted}
            </span>
          );
        }
      }

      if (section === "roles" && key === "name" && typeof value === "string") {
        return roleOrUserTypeLabel(locale, value);
      }

      return cellValue(value);
    },
  }));
}

function stationLabel(row: Row): string {
  const assigned = row.assignedStation;

  if (assigned && typeof assigned === "object") {
    const record = assigned as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name : "";
    const code = typeof record.code === "string" ? record.code : "";

    if (code && name) {
      return `${code} — ${name}`;
    }

    return name || code || "—";
  }

  return "Unassigned";
}

function userDisplayName(row: Row): string {
  const first = typeof row.firstName === "string" ? row.firstName : "";
  const last = typeof row.lastName === "string" ? row.lastName : "";
  const combined = [first, last].filter(Boolean).join(" ").trim();

  return combined || cellValue(row.username);
}

function cardRiderRecord(row: Row): Record<string, unknown> | null {
  const rider = row.rider;
  return rider && typeof rider === "object" ? (rider as Record<string, unknown>) : null;
}

function cardRiderNameCell(row: Row, unassignedLabel: string): string {
  const rider = cardRiderRecord(row);
  if (rider) {
    const id =
      typeof rider.id === "number" ? rider.id : typeof row.userId === "number" ? row.userId : null;
    if (
      id != null &&
      isErasedUser({
        erasedAt: typeof rider.erasedAt === "string" ? rider.erasedAt : null,
        username: typeof rider.username === "string" ? rider.username : null,
      })
    ) {
      return erasedUserLabel(id);
    }
    const first = typeof rider.firstName === "string" ? rider.firstName : "";
    const last = typeof rider.lastName === "string" ? rider.lastName : "";
    const name = [first, last].filter(Boolean).join(" ").trim();
    if (name) {
      return name;
    }
    const username = typeof rider.username === "string" ? rider.username.trim() : "";
    if (username) {
      return username;
    }
  }
  if (row.userId == null) {
    return unassignedLabel;
  }
  return "—";
}

function cardRiderWallet(row: Row): Record<string, unknown> | null {
  const rider = cardRiderRecord(row);
  const wallet = rider?.wallet;
  return wallet && typeof wallet === "object" ? (wallet as Record<string, unknown>) : null;
}

function cardRiderSearchHaystack(row: Row): string {
  const parts: string[] = [];
  const rider = cardRiderRecord(row);
  if (rider) {
    for (const key of ["username", "firstName", "lastName", "email"] as const) {
      const value = rider[key];
      if (typeof value === "string" && value.trim()) {
        parts.push(value.trim());
      }
    }
    if (typeof rider.id === "number") {
      parts.push(String(rider.id));
    }
  }
  if (row.userId != null) {
    parts.push(String(row.userId));
  }
  const wallet = cardRiderWallet(row);
  if (wallet) {
    parts.push(`${walletBalanceNumber(wallet)} ${walletCurrency(wallet)}`);
  }
  return parts.join(" ");
}

type CardRowAction = "block" | "unblock" | "unlink";

/** Blocked wins over expired; an active card past `expiresAt` shows as expired (server sets `expired`). */
function cardStatusSlug(row: Row): string {
  if (row.status === "blocked") {
    return "blocked";
  }
  if (row.expired === true) {
    return "expired";
  }
  return typeof row.status === "string" && row.status ? row.status : "active";
}

function buildCardDataColumns(
  t: TranslateFn,
  locale: import("../../../lib/locale-storage").LocaleCode,
): Column<Row>[] {
  const unassigned = t("tables.headers.unassigned");
  return [
    {
      key: "id",
      header: translateFieldKey(locale, "id"),
      sortValue: (row) => (typeof row.id === "number" ? row.id : -1),
      searchValue: (row) => cellValue(row.id),
      render: (row) => cellValue(row.id),
    },
    {
      key: "token",
      header: translateFieldKey(locale, "token"),
      sortValue: (row) => String(row.token ?? ""),
      searchValue: (row) => cellValue(row.token),
      render: (row) => {
        const token = typeof row.token === "string" ? row.token : "";
        if (!token) {
          return "—";
        }
        const shown = token.length > 20 ? `${token.slice(0, 16)}…` : token;
        return (
          <span className="data-table-ellipsis-inner" title={token}>
            {shown}
          </span>
        );
      },
    },
    {
      key: "status",
      header: translateFieldKey(locale, "status"),
      sortValue: (row) => cardStatusSlug(row),
      searchValue: (row) => cardStatusSlug(row),
      render: (row) => <Badge status={cardStatusSlug(row)} />,
    },
    {
      key: "name",
      header: translateFieldKey(locale, "name"),
      sortValue: (row) => cardRiderNameCell(row, unassigned),
      searchValue: (row) => cardRiderSearchHaystack(row),
      render: (row) => cardRiderNameCell(row, unassigned),
    },
    {
      key: "walletBalance",
      header: t("tables.headers.walletBalance"),
      align: "right",
      sortValue: (row) => {
        const wallet = cardRiderWallet(row);
        return wallet ? walletBalanceNumber(wallet) : -1;
      },
      searchValue: (row) => {
        const wallet = cardRiderWallet(row);
        if (!wallet) {
          return "";
        }
        return `${walletBalanceNumber(wallet)} ${walletCurrency(wallet)}`;
      },
      render: (row) => {
        const wallet = cardRiderWallet(row);
        if (!wallet) {
          return "—";
        }
        return `${walletBalanceNumber(wallet).toLocaleString()} ${walletCurrency(wallet)}`;
      },
    },
  ];
}

function buildWalletDataColumns(t: TranslateFn): Column<Row>[] {
  return [
    {
      key: "holder",
      header: t("tables.headers.holder"),
      sortValue: (row) => walletHolderCell(row).label,
      searchValue: (row) => walletHolderSearchHaystack(row),
      render: (row) => walletHolderCell(row).label,
    },
    {
      key: "holderType",
      header: t("tables.headers.type"),
      sortValue: (row) => walletHolderCell(row).type,
      searchValue: (row) => walletHolderCell(row).type,
      render: (row) => {
        const type = walletHolderCell(row).type;
        if (!type || type === "—") {
          return "—";
        }
        return <Badge status={type} />;
      },
    },
    {
      key: "balance",
      header: "Balance",
      align: "right",
      sortValue: (row) => walletBalanceNumber(row),
      searchValue: (row) => `${walletBalanceNumber(row)} ${walletCurrency(row)}`,
      render: (row) => `${walletBalanceNumber(row).toLocaleString()} ${walletCurrency(row)}`,
    },
  ];
}

function inventoryAssetLabel(row: Row): string {
  if (row.kind === "bike" && row.bike && typeof row.bike === "object") {
    const bike = row.bike as Record<string, unknown>;
    const plate = typeof bike.plateNumber === "string" ? bike.plateNumber : "";
    if (plate) {
      return plate;
    }
  }
  if (row.kind === "battery" && row.battery && typeof row.battery === "object") {
    const battery = row.battery as Record<string, unknown>;
    const serial = typeof battery.serialNumber === "string" ? battery.serialNumber : "";
    if (serial) {
      return serial;
    }
  }
  return row.id != null ? `#${row.id}` : "—";
}

/** Status of the stocked asset (battery or bike); inventory items have no status of their own. */
function inventoryAssetStatus(row: Row): string {
  const asset = row.kind === "bike" ? row.bike : row.kind === "battery" ? row.battery : null;
  if (asset && typeof asset === "object") {
    const status = (asset as Record<string, unknown>).status;
    if (typeof status === "string") {
      return status;
    }
  }
  return "";
}

function buildInventoryDataColumns(): Column<Row>[] {
  return [
    {
      key: "warehouse",
      header: "Warehouse",
      sortValue: (row) => {
        const wh = row.warehouse;
        if (wh && typeof wh === "object") {
          const code = (wh as Record<string, unknown>).code;
          return typeof code === "string" ? code : "";
        }
        return "";
      },
      searchValue: (row) => {
        const wh = row.warehouse;
        if (wh && typeof wh === "object") {
          const o = wh as Record<string, unknown>;
          return [o.code, o.name].filter((v) => typeof v === "string").join(" ");
        }
        return "";
      },
      render: (row) => {
        const wh = row.warehouse;
        if (wh && typeof wh === "object") {
          const code = (wh as Record<string, unknown>).code;
          const name = (wh as Record<string, unknown>).name;
          if (typeof code === "string" && typeof name === "string") {
            return `${code} · ${name}`;
          }
          if (typeof name === "string") {
            return name;
          }
        }
        return cellValue(row.warehouseId);
      },
    },
    {
      key: "kind",
      header: "Kind",
      sortValue: (row) => String(row.kind ?? ""),
      searchValue: (row) => String(row.kind ?? ""),
      render: (row) => cellValue(row.kind),
    },
    {
      key: "asset",
      header: "Asset",
      sortValue: (row) => inventoryAssetLabel(row),
      searchValue: (row) => inventoryAssetLabel(row),
      render: (row) => inventoryAssetLabel(row),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => inventoryAssetStatus(row),
      searchValue: (row) => inventoryAssetStatus(row),
      render: (row) => {
        const status = inventoryAssetStatus(row);
        return status ? <Badge status={status} /> : "—";
      },
    },
    {
      key: "receivedAt",
      header: "Received",
      sortValue: (row) => {
        const v = row.receivedAt;
        return v instanceof Date ? v.getTime() : typeof v === "string" ? Date.parse(v) : 0;
      },
      searchValue: (row) => {
        const v = row.receivedAt;
        const formatted = formatTableDateTime(v);
        return formatted ?? cellValue(v);
      },
      render: (row) => {
        const v = row.receivedAt;
        const formatted = formatTableDateTime(v);
        if (!formatted) {
          return cellValue(v);
        }
        const title = v instanceof Date ? v.toLocaleString() : typeof v === "string" ? new Date(v).toLocaleString() : formatted;
        return (
          <span className="data-table-ellipsis-inner" title={title}>
            {formatted}
          </span>
        );
      },
    },
  ];
}

function bikeBatterySerial(row: Row): string | null {
  const pack = row.currentBattery;
  if (pack && typeof pack === "object") {
    const serial = (pack as Record<string, unknown>).serialNumber;
    return typeof serial === "string" && serial.trim() ? serial.trim() : null;
  }
  return null;
}

function bikeHasBattery(row: Row): boolean {
  if (row.currentBatteryId != null) {
    return true;
  }
  const pack = row.currentBattery;
  return pack != null && typeof pack === "object";
}

type BikeHolder = { kind: "rider" | "owner"; name: string };

/** The rider when one is assigned, otherwise the fleet owner (no rider yet). */
function bikeHolder(row: Row): BikeHolder | null {
  const rider = row.rider;
  if (rider && typeof rider === "object") {
    const r = rider as Record<string, unknown>;
    const full = [r.firstName, r.lastName].filter((v) => typeof v === "string" && v.trim()).join(" ").trim();
    const name = full || (typeof r.username === "string" ? `@${r.username}` : `User #${String(r.id ?? "")}`);
    return { kind: "rider", name };
  }
  const owner = row.owner;
  if (owner && typeof owner === "object") {
    const name = (owner as Record<string, unknown>).name;
    return { kind: "owner", name: typeof name === "string" && name ? name : `Owner #${String(row.ownerId ?? "")}` };
  }
  return null;
}

function buildBikeDataColumns(
  t: TranslateFn,
  locale: import("../../../lib/locale-storage").LocaleCode,
): Column<Row>[] {
  return [
    {
      key: "plateNumber",
      header: translateFieldKey(locale, "plateNumber"),
      sortValue: (row) => String(row.plateNumber ?? ""),
      searchValue: (row) => String(row.plateNumber ?? ""),
      render: (row) => cellValue(row.plateNumber),
    },
    {
      key: "chassisNumber",
      header: translateFieldKey(locale, "chassisNumber"),
      sortValue: (row) => String(row.chassisNumber ?? ""),
      searchValue: (row) => String(row.chassisNumber ?? ""),
      render: (row) => cellValue(row.chassisNumber),
    },
    {
      key: "model",
      header: translateFieldKey(locale, "model"),
      sortValue: (row) => String(row.model ?? ""),
      searchValue: (row) => String(row.model ?? ""),
      render: (row) => cellValue(row.model),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => String(row.status ?? ""),
      searchValue: (row) => String(row.status ?? ""),
      render: (row) => <Badge status={String(row.status ?? "—")} />,
    },
    {
      key: "holder",
      header: t("tables.headers.riderOwner"),
      cellClassName: "data-table-cell-ellipsis",
      // Bikes with a rider sort before bikes still waiting for one.
      sortValue: (row) => {
        const holder = bikeHolder(row);
        return holder ? `${holder.kind === "rider" ? 0 : 1} ${holder.name.toLowerCase()}` : "2";
      },
      searchValue: (row) => bikeHolder(row)?.name ?? "",
      render: (row) => {
        const holder = bikeHolder(row);
        if (!holder) {
          return "—";
        }
        if (holder.kind === "rider") {
          return (
            <span className="data-table-ellipsis-inner" title={holder.name}>
              {holder.name}
            </span>
          );
        }
        const note = t("tables.bikes.noRiderYet");
        return (
          <span className="data-table-ellipsis-inner" title={`${holder.name} · ${note}`}>
            {holder.name} <span className="muted">· {note}</span>
          </span>
        );
      },
    },
    {
      key: "batteryInstalled",
      header: t("tables.headers.batteryInstalled"),
      sortValue: (row) => (bikeHasBattery(row) ? 1 : 0),
      searchValue: (row) => bikeBatterySerial(row) ?? (bikeHasBattery(row) ? t("common.yes") : t("common.no")),
      render: (row) => {
        const installed = bikeHasBattery(row);
        const serial = bikeBatterySerial(row);
        return installed ? (
          <span title={serial ?? undefined}>{serial ?? t("common.yes")}</span>
        ) : (
          t("common.no")
        );
      },
    },
  ];
}

function swapStationName(row: Row): string {
  const station = row.station;
  if (station && typeof station === "object") {
    const record = station as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    if (name) {
      return name;
    }
    const code = typeof record.code === "string" ? record.code.trim() : "";
    if (code) {
      return code;
    }
  }
  return row.stationId != null ? `Station #${row.stationId}` : "";
}

function swapBikePlate(row: Row): string {
  const bike = row.bike;
  if (bike && typeof bike === "object") {
    const plate = (bike as Record<string, unknown>).plateNumber;
    if (typeof plate === "string" && plate.trim()) {
      return plate.trim();
    }
  }
  return "";
}

function buildSwapsDataColumns(
  locale: import("../../../lib/locale-storage").LocaleCode,
  t: TranslateFn,
  onDetail: ((payload: ResourceDetailPayload) => void) | undefined,
): Column<Row>[] {
  const usersTitle = localizedMenuItem("users", t).title;

  const renderBmsPhoto = (row: Row) => {
    const raw =
      typeof row.batteryPercentagePhotoUrl === "string" ? row.batteryPercentagePhotoUrl.trim() : "";
    if (!raw) {
      return "—";
    }
    const href = resolvePublicAssetUrl(raw);
    const label = translate(locale, "actions.row.view");
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="data-table-maps-link"
        title={href}
        onClick={(event) => event.stopPropagation()}
      >
        {label}
      </a>
    );
  };

  return [
    {
      key: "completedAt",
      header: "Time",
      sortValue: (row) => {
        const ms = Date.parse(String(row.completedAt ?? ""));
        return Number.isNaN(ms) ? 0 : ms;
      },
      searchValue: (row) => formatTableDateTime(row.completedAt) ?? "",
      render: (row) => formatTableDateTime(row.completedAt) ?? "—",
    },
    {
      key: "station",
      header: "Station",
      cellClassName: "data-table-cell-ellipsis",
      sortValue: (row) => swapStationName(row),
      searchValue: (row) => {
        const station = row.station;
        const parts = [swapStationName(row)];
        if (station && typeof station === "object") {
          const code = (station as Record<string, unknown>).code;
          if (typeof code === "string") {
            parts.push(code);
          }
        }
        if (row.stationId != null) {
          parts.push(String(row.stationId));
        }
        return parts.join(" ");
      },
      render: (row) => {
        const full = swapStationName(row);
        if (!full) {
          return "—";
        }
        const short = shortStationAddress(full);
        return (
          <span className="data-table-ellipsis-inner" title={full}>
            {short || full}
          </span>
        );
      },
    },
    {
      key: "bikePlate",
      header: translateFieldKey(locale, "plateNumber"),
      sortValue: (row) => swapBikePlate(row),
      searchValue: (row) => swapBikePlate(row),
      render: (row) => {
        const plate = swapBikePlate(row);
        return plate || "—";
      },
    },
    {
      key: "swapper",
      header: translateFieldKey(locale, "swapper"),
      sortValue: (row) => {
        const swapper = row.swapper;
        if (swapper && typeof swapper === "object") {
          const username = (swapper as Record<string, unknown>).username;
          return typeof username === "string" ? username : "";
        }
        return "";
      },
      searchValue: (row) => {
        const swapper = row.swapper;
        if (!swapper || typeof swapper !== "object") {
          return row.swapperId != null ? String(row.swapperId) : "";
        }
        const s = swapper as Record<string, unknown>;
        const parts: string[] = [];
        if (typeof s.username === "string") {
          parts.push(s.username);
        }
        if (typeof s.id === "number") {
          parts.push(String(s.id));
        }
        return parts.join(" ");
      },
      render: (row) => {
        const swapper = row.swapper;
        if (!swapper || typeof swapper !== "object") {
          return "—";
        }
        const s = swapper as Record<string, unknown>;
        const id = typeof s.id === "number" ? s.id : null;
        if (
          id != null &&
          isErasedUser({
            erasedAt: typeof s.erasedAt === "string" ? s.erasedAt : null,
            username: typeof s.username === "string" ? s.username : null,
          })
        ) {
          return erasedUserLabel(id);
        }
        const username = typeof s.username === "string" ? s.username.trim() : "";
        if (!username) {
          return "—";
        }
        if (!onDetail) {
          return username;
        }
        return (
          <button
            type="button"
            className="data-table-maps-link"
            onClick={(event) => {
              event.stopPropagation();
              onDetail(buildResourceDetailPayload("users", usersTitle, s, cellValue, t, locale));
            }}
          >
            {username}
          </button>
        );
      },
    },
    {
      key: "fee",
      header: translateFieldKey(locale, "fee"),
      align: "right",
      sortValue: (row) => Number(row.fee ?? 0),
      searchValue: (row) =>
        row.fee != null && row.fee !== "" ? `${row.fee} ${DEFAULT_CURRENCY}` : "",
      render: (row) =>
        row.fee != null && row.fee !== "" ? `${Number(row.fee).toLocaleString()} ${DEFAULT_CURRENCY}` : "—",
    },
    {
      key: "status",
      header: translateFieldKey(locale, "status"),
      sortValue: (row) => String(row.status ?? ""),
      searchValue: (row) => String(row.status ?? ""),
      render: (row) => <Badge status={String(row.status ?? "—")} />,
    },
    {
      key: "paymentStatus",
      header: translateFieldKey(locale, "paymentStatus"),
      sortValue: (row) => String(row.paymentStatus ?? ""),
      searchValue: (row) => String(row.paymentStatus ?? ""),
      render: (row) => <Badge status={String(row.paymentStatus ?? "—")} />,
    },
    {
      key: "batteryPercentagePhotoUrl",
      header: "BMS photo",
      sortable: false,
      searchValue: (row) => {
        const v = row.batteryPercentagePhotoUrl;
        return typeof v === "string" && v.trim() ? translate(locale, "actions.row.view") : "";
      },
      render: renderBmsPhoto,
    },
  ];
}

type BatteryLocation = { kind: "station" | "bike"; label: string; stationId: number | null };

/** A pack is either mounted on a bike or held at a station (a bike wins if both are set). */
function batteryLocation(row: Row): BatteryLocation | null {
  const bike = row.bike;
  if (bike && typeof bike === "object") {
    const plate = (bike as Record<string, unknown>).plateNumber;
    return { kind: "bike", label: typeof plate === "string" && plate ? plate : "—", stationId: null };
  }
  const station = row.station;
  if (station && typeof station === "object") {
    const name = (station as Record<string, unknown>).name;
    const stationId = typeof row.stationId === "number" ? row.stationId : null;
    return { kind: "station", label: typeof name === "string" && name ? name : "—", stationId };
  }
  return null;
}

function buildBatteryDataColumns(pathPrefix: string): Column<Row>[] {
  return [
    {
      key: "serialNumber",
      header: "Serial",
      sortValue: (row) => String(row.serialNumber ?? ""),
      searchValue: (row) => String(row.serialNumber ?? ""),
      render: (row) => cellValue(row.serialNumber),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => String(row.status ?? ""),
      searchValue: (row) => String(row.status ?? ""),
      render: (row) => <Badge status={String(row.status ?? "—")} />,
    },
    {
      key: "capacity",
      header: "Capacity",
      align: "right",
      sortValue: (row) => Number(row.capacity ?? 0),
      searchValue: (row) => (row.capacity != null ? `${row.capacity} kWh` : ""),
      render: (row) => (row.capacity != null ? `${row.capacity} kWh` : "—"),
    },
    {
      key: "location",
      header: "Location",
      cellClassName: "data-table-cell-ellipsis",
      // Station packs sort before bike packs, then by name / plate.
      sortValue: (row) => {
        const location = batteryLocation(row);
        return location ? `${location.kind === "station" ? 0 : 1} ${location.label.toLowerCase()}` : "2";
      },
      searchValue: (row) => batteryLocation(row)?.label ?? "",
      render: (row) => {
        const location = batteryLocation(row);
        if (!location) {
          return "—";
        }
        const kindLabel = location.kind === "station" ? "Station" : "Bike";
        return (
          <span className="data-table-ellipsis-inner" title={`${kindLabel}: ${location.label}`}>
            <span className="muted">{kindLabel}</span>{" "}
            {location.kind === "station" && location.stationId != null ? (
              <Link
                href={stationDetailHref(pathPrefix, location.stationId)}
                className="data-table-maps-link"
                onClick={(event) => event.stopPropagation()}
              >
                {location.label}
              </Link>
            ) : (
              location.label
            )}
          </span>
        );
      },
    },
    {
      key: "soc",
      header: "SOC",
      align: "right",
      sortValue: (row) => Number(row.soc ?? 0),
      render: (row) => (row.soc != null ? `${row.soc}%` : "—"),
    },
  ];
}

function buildAgentColumns(): Column<Row>[] {
  return [
    {
      key: "name",
      header: "Name",
      sortValue: (row) => String(row.name ?? ""),
      searchValue: (row) => {
        const parts = [row.name, row.email, row.phone, row.userId != null ? String(row.userId) : ""];
        const portalUser = row.portalUser;
        if (portalUser && typeof portalUser === "object") {
          const u = portalUser as Record<string, unknown>;
          parts.push(cellValue(u.username), cellValue(u.email));
        }
        return parts.map((value) => cellValue(value)).join(" ");
      },
      render: (row) => cellValue(row.name),
    },
    {
      key: "phone",
      header: "Phone",
      sortValue: (row) => String(row.phone ?? ""),
      searchValue: (row) => String(row.phone ?? ""),
      render: (row) => cellValue(row.phone),
    },
    {
      key: "wallet",
      header: "Wallet",
      align: "right",
      sortValue: (row) => {
        const wallet = row.wallet;
        if (wallet && typeof wallet === "object") {
          return walletBalanceNumber(wallet as Record<string, unknown>);
        }
        return -1;
      },
      searchValue: (row) => {
        const wallet = row.wallet;
        if (!wallet || typeof wallet !== "object") {
          return "no wallet";
        }
        const w = wallet as Record<string, unknown>;
        return `${walletBalanceNumber(w)} ${walletCurrency(w)}`;
      },
      render: (row) => {
        const wallet = row.wallet;
        if (!wallet || typeof wallet !== "object") {
          return "—";
        }
        const w = wallet as Record<string, unknown>;
        return `${walletBalanceNumber(w).toLocaleString()} ${walletCurrency(w)}`;
      },
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => String(row.status ?? ""),
      searchValue: (row) => String(row.status ?? ""),
      render: (row) => <Badge status={String(row.status ?? "—")} />,
    },
  ];
}

function topUpDirectoryWallet(row: Row): Record<string, unknown> | null {
  if (row.directoryKind === "owner") {
    const wallet = row.wallet;
    return wallet && typeof wallet === "object" ? (wallet as Record<string, unknown>) : null;
  }
  const riderWallet = row.riderWallet ?? row.wallet;
  return riderWallet && typeof riderWallet === "object" ? (riderWallet as Record<string, unknown>) : null;
}

function topUpDirectoryName(row: Row): string {
  if (row.directoryKind === "owner") {
    return cellValue(row.name);
  }
  return userDisplayName(row);
}

function directoryRiderWallet(row: Row): Record<string, unknown> | null {
  const riderWallet = row.riderWallet ?? row.wallet;
  return riderWallet && typeof riderWallet === "object" ? (riderWallet as Record<string, unknown>) : null;
}

function directoryOwnerWallet(row: Row): Record<string, unknown> | null {
  const wallet = row.wallet;
  return wallet && typeof wallet === "object" ? (wallet as Record<string, unknown>) : null;
}

function buildDirectoryRiderColumns(t: TranslateFn): Column<Row>[] {
  const unassigned = t("tables.headers.unassigned");
  const fleetOwnerHeader = t("detail.labels.fleetOwner" as import("../../../lib/i18n/translate").MessageKey);

  // Owners who ride their own fleet are listed as riders, tagged Owner, with "(own fleet)" as their fleet.
  const ownerTag = t("modals.picker.ownerRiderTag");
  const fleetLabel = (row: Row) => {
    const label = directoryFleetOwnerLabel(row);
    if (row.ownerOperator === true && label) {
      return t("tables.riders.ownFleet", { name: label });
    }
    return label;
  };

  return [
    {
      key: "name",
      header: "Name",
      sortValue: (row) => userDisplayName(row),
      searchValue: (row) => {
        const parts = [userDisplayName(row), row.phone, row.email, row.username].map((value) =>
          cellValue(value),
        );
        if (row.ownerOperator === true) {
          parts.push(ownerTag);
        }
        return parts.join(" ");
      },
      render: (row) =>
        row.ownerOperator === true ? (
          <>
            {userDisplayName(row)} <Badge status="owner" />
          </>
        ) : (
          userDisplayName(row)
        ),
    },
    {
      key: "fleetOwner",
      header: fleetOwnerHeader,
      sortValue: (row) => fleetLabel(row) || unassigned,
      searchValue: (row) => {
        const label = fleetLabel(row);
        const parts = [label, row.ownerId != null ? String(row.ownerId) : ""];
        return parts.filter(Boolean).join(" ") || unassigned;
      },
      render: (row) => {
        const label = fleetLabel(row);
        return label || unassigned;
      },
    },
    {
      key: "phone",
      header: "Phone",
      sortValue: (row) => String(row.phone ?? ""),
      searchValue: (row) => String(row.phone ?? ""),
      render: (row) => cellValue(row.phone),
    },
    {
      key: "email",
      header: "Email",
      sortValue: (row) => String(row.email ?? ""),
      searchValue: (row) => String(row.email ?? ""),
      render: (row) => cellValue(row.email),
    },
    {
      key: "wallet",
      header: "Wallet",
      sortValue: (row) => {
        const wallet = directoryRiderWallet(row);
        return wallet ? walletBalanceNumber(wallet) : -1;
      },
      searchValue: (row) => {
        const wallet = directoryRiderWallet(row);
        if (!wallet) {
          return "no wallet";
        }
        return `${walletBalanceNumber(wallet)} ${walletCurrency(wallet)}`;
      },
      render: (row) => {
        const wallet = directoryRiderWallet(row);
        if (!wallet) {
          return "—";
        }
        return `${walletBalanceNumber(wallet).toLocaleString()} ${walletCurrency(wallet)}`;
      },
    },
    {
      key: "plateNumber",
      header: "Plate number",
      sortValue: (row) => directoryRiderPlate(row),
      searchValue: (row) => directoryRiderPlate(row),
      render: (row) => directoryRiderPlate(row) || "—",
    },
  ];
}

/** Plate of the bike assigned to a directory rider (`assignedBike` from `GET /users/riders`). */
function directoryRiderPlate(row: Row): string {
  const bike = row.assignedBike;
  if (!bike || typeof bike !== "object") {
    return "";
  }
  const plate = (bike as Record<string, unknown>).plateNumber;
  return typeof plate === "string" ? plate.trim() : "";
}

function buildDirectoryOwnerColumns(t: TranslateFn): Column<Row>[] {
  return [
    {
      key: "name",
      header: "Name",
      sortValue: (row) => cellValue(row.name),
      searchValue: (row) => {
        const parts = [row.name, row.phone, row.email].map((value) => cellValue(value));
        if (row.isRider === true) {
          parts.push(t("enums.rider"));
        }
        return parts.join(" ");
      },
      // Owners who also ride their own bikes carry a Rider tag (they are listed under Riders too).
      render: (row) =>
        row.isRider === true ? (
          <>
            {cellValue(row.name)} <Badge status="rider" />
          </>
        ) : (
          cellValue(row.name)
        ),
    },
    {
      key: "phone",
      header: "Phone",
      sortValue: (row) => String(row.phone ?? ""),
      searchValue: (row) => String(row.phone ?? ""),
      render: (row) => cellValue(row.phone),
    },
    {
      key: "email",
      header: "Email",
      sortValue: (row) => String(row.email ?? ""),
      searchValue: (row) => String(row.email ?? ""),
      render: (row) => cellValue(row.email),
    },
    {
      key: "wallet",
      header: "Wallet",
      sortValue: (row) => {
        const wallet = directoryOwnerWallet(row);
        return wallet ? walletBalanceNumber(wallet) : -1;
      },
      searchValue: (row) => {
        const wallet = directoryOwnerWallet(row);
        if (!wallet) {
          return "no wallet";
        }
        return `${walletBalanceNumber(wallet)} ${walletCurrency(wallet)}`;
      },
      render: (row) => {
        const wallet = directoryOwnerWallet(row);
        if (!wallet) {
          return "—";
        }
        return `${walletBalanceNumber(wallet).toLocaleString()} ${walletCurrency(wallet)}`;
      },
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => String(row.status ?? ""),
      searchValue: (row) => String(row.status ?? ""),
      render: (row) => <Badge status={String(row.status ?? "—")} />,
    },
  ];
}

function buildUserColumns(): Column<Row>[] {
  return [
    {
      key: "username",
      header: "Username",
      sortValue: (row) => String(row.username ?? ""),
      searchValue: (row) =>
        [row.username, row.firstName, row.lastName, row.email].map((value) => cellValue(value)).join(" "),
      render: (row) => cellValue(row.username),
    },
    {
      key: "name",
      header: "Name",
      sortValue: (row) => userDisplayName(row),
      render: (row) => userDisplayName(row),
    },
    {
      key: "email",
      header: "Email",
      sortValue: (row) => String(row.email ?? ""),
      render: (row) => cellValue(row.email),
    },
    {
      key: "type",
      header: "Type",
      sortValue: (row) => String(row.type ?? ""),
      render: (row) => <Badge status={String(row.type ?? "—")} />,
    },
    {
      key: "active",
      header: "Status",
      sortValue: (row) => (row.isActive === false ? "inactive" : "active"),
      searchValue: (row) => (row.isActive === false ? "inactive" : "active"),
      render: (row) => <Badge status={row.isActive === false ? "inactive" : "active"} />,
    },
    {
      key: "station",
      header: "Station",
      sortValue: (row) => stationLabel(row),
      render: (row) => (row.type === "swapper" ? stationLabel(row) : "—"),
    },
  ];
}

function buildRowActionMenuItems(
  row: Row,
  available: TableRowActionDef[],
  onDetail: ((payload: ResourceDetailPayload) => void) | undefined,
  section: ResourceSection,
  title: string,
  openAssign: (user: SwapperAssignTarget) => void,
  openAssignStationSwapper: (station: StationSwapperAssignTarget) => void,
  openAssignRiderFleetOwner: (user: RiderFleetOwnerAssignTarget) => void,
  openAssociateOwnerRider: (owner: OwnerRiderAssociateTarget) => void,
  openBatteryStationAttach: (battery: BatteryAttachTarget) => void,
  openBatteryBikeAttach: (battery: BatteryBikeAttachTarget) => void,
  openBikeRiderAttach: (bike: BikeRiderAttachTarget) => void,
  openBikeBatteryAttach: (bike: BikeBatteryAttachTarget) => void,
  openCardRiderAssign: (card: CardRiderAssignTarget) => void,
  openWalletTopUp: (wallet: WalletTopUpTarget) => void,
  openAgentWalletTopUp: (target: AgentWalletTopUpTarget) => void,
  openWalletLedger: (account: AccountLedgerTarget) => void,
  navigateToCompanyAccountTransactions: (href: string) => void,
  navigateToStationDetail: (href: string) => void,
  pathPrefix: string,
  openWalletDelete: (payload: { id: number; ownerLabel: string }) => void,
  openResourceEdit: (target: EditResourceTarget) => void,
  openResourceDelete: (payload: { section: ResourceSection; id: number; row: Row }) => void,
  openRolePermissions: (target: RolePermissionsTarget) => void,
  openInventoryIssue?: (target: InventoryIssueTarget) => void,
  returnBatteryToInventory?: (batteryId: number) => void,
  runCardAction?: (card: { id: number; serialNumber?: string }, action: CardRowAction) => void,
  openDirectoryResources?: (target: DirectoryResourcesTarget) => void,
  reverseSwap?: (swap: Row) => void,
  translate?: TranslateFn,
  detailLocale?: import("../../../lib/locale-storage").LocaleCode,
): TableRowMenuItem[] {
  const items: TableRowMenuItem[] = [];

  if (onDetail) {
    items.push({
      id: "view",
      label: translate ? translate("actions.row.view") : "View",
      onSelect: () =>
        onDetail(buildResourceDetailPayload(section, title, row, cellValue, translate, detailLocale)),
    });
  }

  for (const def of available) {
    if (def.visibleForRow && !def.visibleForRow(row)) {
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.attachBatteryStation) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }

      const serial = typeof row.serialNumber === "string" ? row.serialNumber : undefined;

      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openBatteryStationAttach({ id, serialNumber: serial }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.attachBatteryBike) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }

      const serial = typeof row.serialNumber === "string" ? row.serialNumber : undefined;

      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openBatteryBikeAttach({ id, serialNumber: serial }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.attachBikeBattery) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }

      const plateNumber = typeof row.plateNumber === "string" ? row.plateNumber : undefined;
      const serialNumber = typeof row.serialNumber === "string" ? row.serialNumber : undefined;

      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openBikeBatteryAttach({ id, plateNumber, serialNumber }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.attachBikeRider) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }

      const plateNumber = typeof row.plateNumber === "string" ? row.plateNumber : undefined;
      const serialNumber = typeof row.serialNumber === "string" ? row.serialNumber : undefined;
      const currentUserId =
        typeof row.userId === "number" ? row.userId : row.userId === null ? null : undefined;

      const hasRider = row.userId != null || (row.rider != null && typeof row.rider === "object");
      items.push({
        id: def.id,
        label:
          hasRider && translate
            ? translate("actions.row.reassignBikeRider" as import("../../../lib/i18n/translate").MessageKey)
            : def.label,
        onSelect: () =>
          openBikeRiderAttach({
            id,
            plateNumber,
            serialNumber,
            currentUserId,
            hasBatteryInstalled: bikeHasBattery(row),
            ownerId: typeof row.ownerId === "number" ? row.ownerId : null,
          }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.assignCardRider) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }

      const serialNumber = typeof row.serialNumber === "string" ? row.serialNumber : undefined;
      const token = typeof row.token === "string" ? row.token : undefined;
      const currentUserId =
        typeof row.userId === "number" ? row.userId : row.userId === null ? null : undefined;

      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openCardRiderAssign({ id, serialNumber, token, currentUserId }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.assignSwapperStation) {
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openAssign(row as unknown as SwapperAssignTarget),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.assignStationSwapper) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      const code = typeof row.code === "string" ? row.code : `#${id}`;
      const name = typeof row.name === "string" ? row.name : `Station #${id}`;
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openAssignStationSwapper({ id, code, name }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.assignRiderFleetOwner) {
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openAssignRiderFleetOwner(row as unknown as RiderFleetOwnerAssignTarget),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.associateOwnerRider) {
      const id = row.id;
      const name = typeof row.name === "string" ? row.name : `Owner #${id ?? "—"}`;
      if (typeof id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openAssociateOwnerRider({ id, name }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.walletTopUp) {
      if (section === "riders" || section === "owners") {
        const target = agentDirectoryTopUpTargetFromRow(
          section === "owners" ? { ...row, directoryKind: "owner" } : row,
        );
        if (!target) {
          continue;
        }
        items.push({
          id: def.id,
          label: def.label,
          onSelect: () => openAgentWalletTopUp(target),
        });
        continue;
      }

      if (section === "agents") {
        const target = agentFloatTopUpTargetFromRow(row);
        if (!target) {
          continue;
        }
        items.push({
          id: def.id,
          label: def.label,
          onSelect: () => openWalletTopUp(target),
        });
        continue;
      }

      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }

      const { label } = walletHolderCell(row);

      items.push({
        id: def.id,
        label: def.label,
        onSelect: () =>
          openWalletTopUp({
            id,
            ownerLabel: label,
            currency: walletCurrency(row),
            currentBalance: walletBalanceNumber(row),
          }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.walletLedger) {
      const target =
        section === "riders" || section === "owners"
          ? agentDirectoryLedgerTargetFromRow(
              section === "owners" ? { ...row, directoryKind: "owner" } : row,
            )
          : walletLedgerTargetFromRow(row);
      if (!target) {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openWalletLedger(target),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.companyAccountLedger) {
      const href = companyAccountTransactionsHref(row, pathPrefix);
      if (!href) {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => navigateToCompanyAccountTransactions(href),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.stationOpen) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => navigateToStationDetail(stationDetailHref(pathPrefix, id)),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.warehouseOpen) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => navigateToStationDetail(warehouseDetailHref(pathPrefix, id)),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.walletDelete) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () =>
          openWalletDelete({ id, ownerLabel: walletDeleteLabelFromRow(row) }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.sellInventoryBike && openInventoryIssue) {
      const id = row.id;
      const bikeId = row.bikeId;
      if (typeof id !== "number" || typeof bikeId !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () =>
          openInventoryIssue({
            inventoryId: id,
            mode: "sell-bike",
            bikeId,
            label: inventoryAssetLabel(row),
          }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.issueInventoryBatteryStation && openInventoryIssue) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () =>
          openInventoryIssue({
            inventoryId: id,
            mode: "battery-station",
            label: inventoryAssetLabel(row),
          }),
      });
      continue;
    }

    if (
      runCardAction &&
      (def.id === TABLE_ROW_ACTION_IDS.blockCard ||
        def.id === TABLE_ROW_ACTION_IDS.unblockCard ||
        def.id === TABLE_ROW_ACTION_IDS.unlinkCard)
    ) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      const serialNumber = typeof row.serialNumber === "string" ? row.serialNumber : undefined;
      const action: CardRowAction =
        def.id === TABLE_ROW_ACTION_IDS.blockCard
          ? "block"
          : def.id === TABLE_ROW_ACTION_IDS.unblockCard
            ? "unblock"
            : "unlink";
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => runCardAction({ id, serialNumber }, action),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.reverseSwap) {
      if (!reverseSwap || typeof row.id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => reverseSwap(row),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.sendBatteryToInventory && returnBatteryToInventory) {
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => returnBatteryToInventory(id),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.rolePermissions) {
      const id = row.id;
      const name = typeof row.name === "string" ? row.name : "";
      if (typeof id !== "number" || !name) {
        continue;
      }
      const permissions = Array.isArray(row.permissions)
        ? row.permissions.filter((p): p is string => typeof p === "string")
        : [];
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openRolePermissions({ id, name, permissions }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.viewDirectoryResources) {
      if ((section !== "riders" && section !== "owners") || !openDirectoryResources) {
        continue;
      }
      const directoryTarget = directoryResourcesTargetFromRow(row);
      if (!directoryTarget) {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openDirectoryResources(directoryTarget),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.resourceEdit) {
      if (section === "wallets") {
        continue;
      }
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      const editSection: ResourceSection = section;
      const fields = translate
        ? getLocalizedResourceUpdateFields(editSection, translate, row)
        : editSection === "users"
          ? getUserUpdateFieldsForRow(row)
          : getResourceUpdateFields(editSection, row);
      if (!fields?.length) {
        continue;
      }
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openResourceEdit({ section: editSection, id, row, fields }),
      });
      continue;
    }

    if (def.id === TABLE_ROW_ACTION_IDS.resourceDelete) {
      if (section === "wallets") {
        continue;
      }
      const id = row.id;
      if (typeof id !== "number") {
        continue;
      }
      const deleteSection: ResourceSection = section;
      items.push({
        id: def.id,
        label: def.label,
        onSelect: () => openResourceDelete({ section: deleteSection, id, row }),
      });
      continue;
    }

  }

  return items;
}

function appendActionsColumn(
  baseColumns: Column<Row>[],
  available: TableRowActionDef[],
  onDetail: ((payload: ResourceDetailPayload) => void) | undefined,
  section: ResourceSection,
  title: string,
  openAssign: (user: SwapperAssignTarget) => void,
  openAssignStationSwapper: (station: StationSwapperAssignTarget) => void,
  openAssignRiderFleetOwner: (user: RiderFleetOwnerAssignTarget) => void,
  openAssociateOwnerRider: (owner: OwnerRiderAssociateTarget) => void,
  openBatteryStationAttach: (battery: BatteryAttachTarget) => void,
  openBatteryBikeAttach: (battery: BatteryBikeAttachTarget) => void,
  openBikeRiderAttach: (bike: BikeRiderAttachTarget) => void,
  openBikeBatteryAttach: (bike: BikeBatteryAttachTarget) => void,
  openCardRiderAssign: (card: CardRiderAssignTarget) => void,
  openWalletTopUp: (wallet: WalletTopUpTarget) => void,
  openAgentWalletTopUp: (target: AgentWalletTopUpTarget) => void,
  openWalletLedger: (account: AccountLedgerTarget) => void,
  navigateToCompanyAccountTransactions: (href: string) => void,
  navigateToStationDetail: (href: string) => void,
  pathPrefix: string,
  openWalletDelete: (payload: { id: number; ownerLabel: string }) => void,
  openResourceEdit: (target: EditResourceTarget) => void,
  openResourceDelete: (payload: { section: ResourceSection; id: number; row: Row }) => void,
  openRolePermissions: (target: RolePermissionsTarget) => void,
  openInventoryIssue?: (target: InventoryIssueTarget) => void,
  returnBatteryToInventory?: (batteryId: number) => void,
  runCardAction?: (card: { id: number; serialNumber?: string }, action: CardRowAction) => void,
  openDirectoryResources?: (target: DirectoryResourcesTarget) => void,
  reverseSwap?: (swap: Row) => void,
  translate?: TranslateFn,
  detailLocale?: import("../../../lib/locale-storage").LocaleCode,
): Column<Row>[] {
  return [
    ...baseColumns,
    {
      key: "actions",
      header: translate ? translate("tables.headers.actions") : "Actions",
      align: "right",
      sortable: false,
      searchValue: (row) => {
        const menuItems = buildRowActionMenuItems(
          row,
          available,
          onDetail,
          section,
          title,
          openAssign,
          openAssignStationSwapper,
          openAssignRiderFleetOwner,
          openAssociateOwnerRider,
          openBatteryStationAttach,
          openBatteryBikeAttach,
          openBikeRiderAttach,
          openBikeBatteryAttach,
          openCardRiderAssign,
          openWalletTopUp,
          openAgentWalletTopUp,
          openWalletLedger,
          navigateToCompanyAccountTransactions,
          navigateToStationDetail,
          pathPrefix,
          openWalletDelete,
          openResourceEdit,
          openResourceDelete,
          openRolePermissions,
          openInventoryIssue,
          returnBatteryToInventory,
          runCardAction,
          openDirectoryResources,
          reverseSwap,
          translate,
          detailLocale,
        );
        return menuItems.map((item) => item.label).join(" ");
      },
      render: (row) => {
        const menuItems = buildRowActionMenuItems(
          row,
          available,
          onDetail,
          section,
          title,
          openAssign,
          openAssignStationSwapper,
          openAssignRiderFleetOwner,
          openAssociateOwnerRider,
          openBatteryStationAttach,
          openBatteryBikeAttach,
          openBikeRiderAttach,
          openBikeBatteryAttach,
          openCardRiderAssign,
          openWalletTopUp,
          openAgentWalletTopUp,
          openWalletLedger,
          navigateToCompanyAccountTransactions,
          navigateToStationDetail,
          pathPrefix,
          openWalletDelete,
          openResourceEdit,
          openResourceDelete,
          openRolePermissions,
          openInventoryIssue,
          returnBatteryToInventory,
          runCardAction,
          openDirectoryResources,
          reverseSwap,
          translate,
          detailLocale,
        );

        if (menuItems.length === 0) {
          return <span className="table-actions-placeholder">—</span>;
        }

        return (
          <div className="table-actions-cell">
            <TableRowActionsMenu items={menuItems} />
          </div>
        );
      },
    },
  ];
}

type ApiResourcePanelProps = {
  section: ResourceSection;
  apiPath: string;
  title: string;
  /** Account route prefix, e.g. `/account` — used for in-app navigation from row actions. */
  pathPrefix?: string;
  onForbidden?: () => void;
  onDetail?: (payload: ResourceDetailPayload) => void;
  onRecordsChange?: (count: number) => void;
  onCreateError?: (message: string) => void;
  onCreateSuccess?: () => void;
  onAssignSuccess?: () => void;
  onAssignError?: (message: string) => void;
  onBatteryStationSuccess?: () => void;
  onBatteryStationError?: (message: string) => void;
  onBatteryBikeSuccess?: () => void;
  onBatteryBikeError?: (message: string) => void;
  onBikeRiderSuccess?: () => void;
  onBikeRiderError?: (message: string) => void;
  onCardRiderSuccess?: () => void;
  onCardRiderError?: (message: string) => void;
  onWalletTopUpSuccess?: () => void;
  onWalletTopUpError?: (message: string) => void;
  onWalletDeleteSuccess?: () => void;
  onWalletDeleteError?: (message: string) => void;
  onResourceEditSuccess?: () => void;
  onResourceEditError?: (message: string) => void;
  onResourceDeleteSuccess?: () => void;
  onResourceDeleteError?: (message: string) => void;
  /** Bumps when parent wants a fresh fetch (e.g. after closing a global modal). */
  reloadKey?: number;
};

export function ApiResourcePanel({
  section,
  apiPath,
  title,
  pathPrefix = "/account",
  onForbidden,
  onDetail,
  onRecordsChange,
  onCreateError,
  onCreateSuccess,
  onAssignSuccess,
  onAssignError,
  onBatteryStationSuccess,
  onBatteryStationError,
  onBatteryBikeSuccess,
  onBatteryBikeError,
  onBikeRiderSuccess,
  onBikeRiderError,
  onCardRiderSuccess,
  onCardRiderError,
  onWalletTopUpSuccess,
  onWalletTopUpError,
  onWalletDeleteSuccess,
  onWalletDeleteError,
  onResourceEditSuccess,
  onResourceEditError,
  onResourceDeleteSuccess,
  onResourceDeleteError,
  reloadKey = 0,
}: ApiResourcePanelProps) {
  const t = useT();
  const [confirm, confirmElement] = useConfirm();
  const { locale } = useLocale();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  /** Cursor of the next server batch; `null` once the whole list is loaded (or the endpoint isn't paged). */
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  /** Bumped by every first-batch load, so a next batch from a previous load is dropped. */
  const loadGeneration = useRef(0);
  const paginated = isPaginatedApiPath(apiPath);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [sessionPermissions, setSessionPermissions] = useState<string[]>([]);
  const [assignUser, setAssignUser] = useState<SwapperAssignTarget | null>(null);
  const [assignStationSwapper, setAssignStationSwapper] = useState<StationSwapperAssignTarget | null>(null);
  const [assignRiderFleetOwner, setAssignRiderFleetOwner] = useState<RiderFleetOwnerAssignTarget | null>(null);
  const [associateOwnerRider, setAssociateOwnerRider] = useState<OwnerRiderAssociateTarget | null>(null);
  const [attachBatteryStation, setAttachBatteryStation] = useState<BatteryAttachTarget | null>(null);
  const [attachBatteryBike, setAttachBatteryBike] = useState<BatteryBikeAttachTarget | null>(null);
  const [attachBikeRider, setAttachBikeRider] = useState<BikeRiderAttachTarget | null>(null);
  const [attachBikeBattery, setAttachBikeBattery] = useState<BikeBatteryAttachTarget | null>(null);
  const [assignCardRider, setAssignCardRider] = useState<CardRiderAssignTarget | null>(null);
  const [walletTopUp, setWalletTopUp] = useState<WalletTopUpTarget | null>(null);
  const [agentWalletTopUp, setAgentWalletTopUp] = useState<AgentWalletTopUpTarget | null>(null);
  const [walletLedger, setWalletLedger] = useState<AccountLedgerTarget | null>(null);
  const [walletDelete, setWalletDelete] = useState<{ id: number; ownerLabel: string } | null>(null);
  const [reverseSwapTarget, setReverseSwapTarget] = useState<ReverseSwapTarget | null>(null);
  const [resourceEdit, setResourceEdit] = useState<EditResourceTarget | null>(null);
  const [resourceDelete, setResourceDelete] = useState<{ section: ResourceSection; id: number; row: Row } | null>(null);
  const [rolePermissionsEdit, setRolePermissionsEdit] = useState<RolePermissionsTarget | null>(null);
  const [inventoryIssue, setInventoryIssue] = useState<InventoryIssueTarget | null>(null);
  const [directoryResources, setDirectoryResources] = useState<DirectoryResourcesTarget | null>(null);
  const onForbiddenRef = useRef(onForbidden);
  const onRecordsChangeRef = useRef(onRecordsChange);

  useEffect(() => {
    onForbiddenRef.current = onForbidden;
    onRecordsChangeRef.current = onRecordsChange;
  });

  useEffect(() => {
    let active = true;

    const loadPermissions = async () => {
      try {
        const response = await authFetch("/auth/me");

        if (response.status === 401) {
          onForbiddenRef.current?.();
          return;
        }

        if (!response.ok) {
          if (active) {
            setSessionPermissions([]);
          }
          return;
        }

        const data = (await response.json()) as unknown;

        if (!active || !data || typeof data !== "object") {
          return;
        }

        const permissions = (data as AuthUser).permissions;
        setSessionPermissions(Array.isArray(permissions) ? [...permissions] : []);
      } catch {
        if (active) {
          setSessionPermissions([]);
        }
      }
    };

    void loadPermissions();

    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(() => {
    setReloadToken((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const generation = ++loadGeneration.current;

    const load = async () => {
      setLoading(true);
      setLoadingMore(false);
      setError(null);

      try {
        const response = await authFetch(paginated ? pagedApiPath(apiPath, null) : apiPath);

        if (response.status === 401) {
          onForbiddenRef.current?.();
          return;
        }

        if (response.status === 403) {
          if (active) {
            setRows([]);
            setNextCursor(null);
            setError(await userMessageFromResponse("load", response));
            onRecordsChangeRef.current?.(0);
          }
          return;
        }

        if (!response.ok) {
          if (active) {
            setRows([]);
            setNextCursor(null);
            setError(await userMessageFromResponse("load", response));
            onRecordsChangeRef.current?.(0);
          }
          return;
        }

        const data = (await response.json()) as unknown;

        if (!active) {
          return;
        }

        const nextRows = Array.isArray(data) ? (data as Row[]) : [];
        const cursor = paginated ? nextCursorFrom(response) : null;
        setRows(nextRows);
        setNextCursor(cursor);
        // Paged lists report from the effect below, once the last batch is in.
        if (!paginated) {
          const visibleCount =
            section === "riders"
              ? nextRows.filter((row) => row.directoryKind !== "owner").length
              : nextRows.length;
          onRecordsChangeRef.current?.(visibleCount);
        }
      } catch {
        if (!active || generation !== loadGeneration.current) {
          return;
        }

        setRows([]);
        setNextCursor(null);
        setError(userMessageForNetwork("load"));
        onRecordsChangeRef.current?.(0);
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
  }, [apiPath, paginated, reloadKey, reloadToken, section]);

  const loadMore = useCallback(async () => {
    if (!paginated || nextCursor === null || loadingMore) {
      return;
    }
    const generation = loadGeneration.current;
    setLoadingMore(true);

    try {
      const response = await authFetch(pagedApiPath(apiPath, nextCursor));

      if (response.status === 401) {
        onForbiddenRef.current?.();
        return;
      }
      if (generation !== loadGeneration.current) {
        return;
      }
      if (!response.ok) {
        setError(await userMessageFromResponse("load", response));
        return;
      }

      const data = (await response.json()) as unknown;
      if (generation !== loadGeneration.current) {
        return;
      }

      const batch = Array.isArray(data) ? (data as Row[]) : [];
      const cursor = nextCursorFrom(response);
      setRows((current) => {
        // Rows created since the first batch can shift a keyset page; skip any already shown.
        const seen = new Set(current.map((row) => row.id));
        return [...current, ...batch.filter((row) => row.id == null || !seen.has(row.id))];
      });
      setNextCursor(cursor);
      setError(null);
    } catch {
      if (generation === loadGeneration.current) {
        setError(userMessageForNetwork("load"));
      }
    } finally {
      if (generation === loadGeneration.current) {
        setLoadingMore(false);
      }
    }
  }, [apiPath, loadingMore, nextCursor, paginated]);

  // A partial list would understate the nav count (the workspace takes it from the full list), so a
  // paged list reports only once its last batch is loaded.
  useEffect(() => {
    if (paginated && !loading && nextCursor === null) {
      onRecordsChangeRef.current?.(rows.length);
    }
  }, [loading, nextCursor, paginated, rows.length]);

  const openAssign = useCallback((user: SwapperAssignTarget) => {
    setAssignUser(user);
  }, []);

  const openAssignStationSwapper = useCallback((station: StationSwapperAssignTarget) => {
    setAssignStationSwapper(station);
  }, []);

  const openAssignRiderFleetOwner = useCallback((user: RiderFleetOwnerAssignTarget) => {
    setAssignRiderFleetOwner(user);
  }, []);

  const openAssociateOwnerRider = useCallback((owner: OwnerRiderAssociateTarget) => {
    setAssociateOwnerRider(owner);
  }, []);

  const openBatteryStationAttach = useCallback((battery: BatteryAttachTarget) => {
    setAttachBatteryStation(battery);
  }, []);

  const openBatteryBikeAttach = useCallback((battery: BatteryBikeAttachTarget) => {
    setAttachBatteryBike(battery);
  }, []);

  const openBikeRiderAttach = useCallback((bikeTarget: BikeRiderAttachTarget) => {
    setAttachBikeRider(bikeTarget);
  }, []);

  const openBikeBatteryAttach = useCallback((bikeTarget: BikeBatteryAttachTarget) => {
    setAttachBikeBattery(bikeTarget);
  }, []);

  const openCardRiderAssign = useCallback((cardTarget: CardRiderAssignTarget) => {
    setAssignCardRider(cardTarget);
  }, []);

  const openWalletTopUpModal = useCallback((wallet: WalletTopUpTarget) => {
    setWalletTopUp(wallet);
  }, []);

  const openAgentWalletTopUpModal = useCallback((target: AgentWalletTopUpTarget) => {
    setAgentWalletTopUp(target);
  }, []);

  const openWalletLedgerModal = useCallback((target: AccountLedgerTarget) => {
    setWalletLedger(target);
  }, []);

  const navigateToCompanyAccountTransactions = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router],
  );

  const navigateToStationDetail = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router],
  );

  const openStationFromRow = useCallback(
    (row: Row) => {
      const id = row.id;
      if (typeof id === "number") {
        router.push(stationDetailHref(pathPrefix, id));
        return;
      }
      onDetail?.(buildResourceDetailPayload(section, title, row, cellValue, t, locale));
    },
    [onDetail, pathPrefix, router, section, title],
  );

  const openWalletDeleteModal = useCallback((payload: { id: number; ownerLabel: string }) => {
    setWalletDelete(payload);
  }, []);

  const openResourceEditModal = useCallback((target: EditResourceTarget) => {
    setResourceEdit(target);
  }, []);

  const openResourceDeleteModal = useCallback((payload: { section: ResourceSection; id: number; row: Row }) => {
    setResourceDelete(payload);
  }, []);

  const openRolePermissionsModal = useCallback((target: RolePermissionsTarget) => {
    setRolePermissionsEdit(target);
  }, []);

  const openDirectoryResourcesModal = useCallback((target: DirectoryResourcesTarget) => {
    setDirectoryResources(target);
  }, []);

  const onDirectoryBikeDetail = useCallback(
    (bike: Row) => {
      if (!onDetail) {
        return;
      }
      const bikeTitle = localizedMenuItem("bikes", t).title;
      onDetail(buildResourceDetailPayload("bikes", bikeTitle, bike, cellValue, t, locale));
      setDirectoryResources(null);
    },
    [locale, onDetail, t],
  );

  const returnBatteryToInventory = useCallback(
    async (batteryId: number) => {
      try {
        const response = await authFetch(`/inventory/return/battery/${batteryId}`, { method: "POST" });
        if (!response.ok) {
          const message = await userMessageFromResponse("create", response);
          onCreateError?.(message);
          return;
        }
        reload();
        onCreateSuccess?.();
      } catch {
        onCreateError?.(userMessageForNetwork("create"));
      }
    },
    [onCreateError, onCreateSuccess, reload],
  );

  const runCardAction = useCallback(
    async (card: { id: number; serialNumber?: string }, action: CardRowAction) => {
      if (
        action === "unlink" &&
        !(await confirm({
          title: t("modals.confirm.unlinkCardTitle"),
          message: t("actions.row.unlinkCardConfirm", { serial: card.serialNumber ?? `#${card.id}` }),
          confirmLabel: t("actions.row.unlinkCard"),
          danger: true,
        }))
      ) {
        return;
      }
      try {
        const response = await authFetch(`/cards/${card.id}/${action}`, { method: "POST" });
        if (!response.ok) {
          onResourceEditError?.(await userMessageFromResponse("create", response));
          return;
        }
        reload();
        onResourceEditSuccess?.();
      } catch {
        onResourceEditError?.(userMessageForNetwork("create"));
      }
    },
    [confirm, onResourceEditError, onResourceEditSuccess, reload, t],
  );

  const reverseSwap = useCallback((swap: Row) => {
    if (typeof swap.id === "number") {
      setReverseSwapTarget({ id: swap.id, fee: swap.fee });
    }
  }, []);

  const allRowActionsForSection = useMemo(
    () => localizeRowActions(getAvailableRowActions(section, sessionPermissions), t, section),
    [section, sessionPermissions, t],
  );

  const tableRows = useMemo(() => {
    if (section === "riders") {
      return rows.filter((row) => row.directoryKind !== "owner");
    }
    return rows;
  }, [rows, section]);


  const wrapColumnsWithActions = useCallback(
    (base: Column<Row>[], available: TableRowActionDef[]) =>
      appendActionsColumn(
        base,
        available,
        onDetail,
        section,
        title,
        openAssign,
        openAssignStationSwapper,
        openAssignRiderFleetOwner,
        openAssociateOwnerRider,
        openBatteryStationAttach,
        openBatteryBikeAttach,
        openBikeRiderAttach,
        openBikeBatteryAttach,
        openCardRiderAssign,
        openWalletTopUpModal,
        openAgentWalletTopUpModal,
        openWalletLedgerModal,
        navigateToCompanyAccountTransactions,
        navigateToStationDetail,
        pathPrefix,
        openWalletDeleteModal,
        openResourceEditModal,
        openResourceDeleteModal,
        openRolePermissionsModal,
        setInventoryIssue,
        returnBatteryToInventory,
        runCardAction,
        openDirectoryResourcesModal,
        reverseSwap,
        t,
        locale,
      ),
    [
      onDetail,
      section,
      title,
      openAssign,
      openAssignStationSwapper,
      openAssignRiderFleetOwner,
      openAssociateOwnerRider,
      openBikeRiderAttach,
      openBikeBatteryAttach,
      openCardRiderAssign,
      openBatteryBikeAttach,
      openBatteryStationAttach,
      openWalletTopUpModal,
      openAgentWalletTopUpModal,
      openWalletLedgerModal,
      navigateToCompanyAccountTransactions,
      navigateToStationDetail,
      pathPrefix,
      openWalletDeleteModal,
      openResourceEditModal,
      openResourceDeleteModal,
      openRolePermissionsModal,
      returnBatteryToInventory,
      runCardAction,
      openDirectoryResourcesModal,
      reverseSwap,
      t,
      locale,
    ],
  );

  const columns = useMemo(() => {
    let base: Column<Row>[];

    if (section === "riders") {
      base = buildDirectoryRiderColumns(t);
    } else if (section === "owners") {
      base = buildDirectoryOwnerColumns(t);
    } else if (section === "users") {
      base = buildUserColumns();
    } else if (section === "batteries") {
      base = buildBatteryDataColumns(pathPrefix);
    } else if (section === "bikes") {
      base = buildBikeDataColumns(t, locale);
    } else if (section === "inventory") {
      base = buildInventoryDataColumns();
    } else if (section === "wallets") {
      base = buildWalletDataColumns(t);
    } else if (section === "agents") {
      base = buildAgentColumns();
    } else if (section === "cards") {
      base = buildCardDataColumns(t, locale);
    } else if (section === "stations") {
      base = buildStationDataColumns(pathPrefix, locale);
    } else if (section === "warehouses") {
      base = buildWarehouseDataColumns(pathPrefix, locale);
    } else if (section === "swaps") {
      base = buildSwapsDataColumns(locale, t, onDetail);
    } else {
      base = buildColumns(rows, locale, section);
    }

    return wrapColumnsWithActions(base, allRowActionsForSection);
  }, [
    wrapColumnsWithActions,
    allRowActionsForSection,
    onDetail,
    openAssign,
    openAssignStationSwapper,
    openAssignRiderFleetOwner,
    openAssociateOwnerRider,
    openBikeRiderAttach,
    openBikeBatteryAttach,
    openCardRiderAssign,
    openBatteryBikeAttach,
    openBatteryStationAttach,
    openWalletTopUpModal,
    openAgentWalletTopUpModal,
    openWalletLedgerModal,
    navigateToCompanyAccountTransactions,
    navigateToStationDetail,
    pathPrefix,
    openWalletDeleteModal,
    openResourceEditModal,
    openResourceDeleteModal,
    openRolePermissionsModal,
    returnBatteryToInventory,
    runCardAction,
    openDirectoryResourcesModal,
    reverseSwap,
    rows,
    section,
    title,
    t,
    locale,
  ]);

  const tableSelectFilters = useMemo(
    () => buildResourceTableFilters(section, tableRows),
    [section, tableRows],
  );

  const tableSortOptions = useMemo(() => buildResourceTableSortOptions(section, columns), [columns, section]);

  const tableDefaultSortKey = useMemo(() => resourceTableDefaultSortKey(section, columns), [columns, section]);

  const searchPlaceholderFromSection =
    section === "users"
      ? "Search users…"
      : section === "riders"
        ? "Search riders…"
        : section === "owners"
          ? "Search owners…"
          : section === "batteries"
        ? "Search batteries…"
        : section === "inventory"
          ? "Search warehouse stock…"
        : section === "swaps"
          ? "Search swaps…"
          : section === "wallets"
            ? "Search wallets…"
            : section === "agents"
              ? "Search agents…"
              : section === "companyAccounts"
                ? "Search company accounts…"
                : section === "stations"
                  ? "Search stations…"
                  : undefined;

  const recordCountLabel = (count: number) =>
    loading && count > 0
      ? "Refreshing…"
      : loading
        ? "Loading…"
        : error && count === 0
          ? "Unavailable"
          : `${count}${nextCursor !== null ? "+" : ""} records`;

  return (
    <>
      <article className="card panel">
        <div className="panel-head">
          <h2>{title}</h2>
          <div className="panel-head-actions">
            <span>{recordCountLabel(tableRows.length)}</span>
            <CreateResourceButton
              section={section}
              permissions={sessionPermissions}
              onCreated={() => {
                reload();
                onCreateSuccess?.();
              }}
              onError={onCreateError}
            />
          </div>
        </div>
        {error ? <p className="resource-error">{error}</p> : null}
        <DataTable
          key={section}
          className="data-table-panel"
          columns={columns}
          rows={tableRows}
          loading={loading}
          rowKey={(row) => String(row.id ?? JSON.stringify(row))}
          empty={error ? t("table.emptyLoadError") : t("table.noRecordsYet")}
          searchPlaceholder={searchPlaceholderFromSection}
          selectFilters={tableSelectFilters}
          sortOptions={tableSortOptions}
          defaultSortKey={tableDefaultSortKey}
          defaultSortDirection={section === "swaps" ? "desc" : "asc"}
          hasMore={nextCursor !== null}
          loadingMore={loadingMore}
          onLoadMore={() => void loadMore()}
          onRowClick={
            section === "stations"
              ? openStationFromRow
              : section === "warehouses" && userMayUsePermission(sessionPermissions, PERMISSIONS.inventory.read)
                ? (row) => {
                    if (typeof row.id === "number") {
                      router.push(warehouseDetailHref(pathPrefix, row.id));
                    }
                  }
              : onDetail
                ? (row) => onDetail(buildResourceDetailPayload(section, title, row, cellValue, t, locale))
                : undefined
          }
        />
      </article>

      <AssignSwapperStationModal
        open={assignUser !== null}
        user={assignUser}
        onClose={() => setAssignUser(null)}
        onSaved={() => {
          reload();
          onAssignSuccess?.();
        }}
        onError={onAssignError}
      />

      <AssignStationSwapperModal
        open={assignStationSwapper !== null}
        station={assignStationSwapper}
        onClose={() => setAssignStationSwapper(null)}
        onSaved={() => {
          reload();
          onAssignSuccess?.();
        }}
        onError={onAssignError}
      />

      <AssignRiderFleetOwnerModal
        open={assignRiderFleetOwner !== null}
        user={assignRiderFleetOwner}
        onClose={() => setAssignRiderFleetOwner(null)}
        onSaved={() => {
          reload();
          onAssignSuccess?.();
        }}
        onError={onAssignError}
      />

      <AssociateOwnerRiderModal
        open={associateOwnerRider !== null}
        owner={associateOwnerRider}
        onClose={() => setAssociateOwnerRider(null)}
        onSaved={() => {
          reload();
          onAssignSuccess?.();
        }}
        onError={onAssignError}
      />

      <AttachBatteryStationModal
        open={attachBatteryStation !== null}
        battery={attachBatteryStation}
        onClose={() => setAttachBatteryStation(null)}
        onSaved={() => {
          reload();
          onBatteryStationSuccess?.();
        }}
        onError={onBatteryStationError}
      />

      <AttachBatteryBikeModal
        open={attachBatteryBike !== null}
        battery={attachBatteryBike}
        onClose={() => setAttachBatteryBike(null)}
        onSaved={() => {
          reload();
          onBatteryBikeSuccess?.();
        }}
        onError={onBatteryBikeError}
      />

      <AttachBikeRiderModal
        key={attachBikeRider != null ? `bike-rider-${attachBikeRider.id}` : "bike-rider-closed"}
        open={attachBikeRider !== null}
        bike={attachBikeRider}
        onClose={() => setAttachBikeRider(null)}
        onSaved={() => {
          reload();
          onBikeRiderSuccess?.();
        }}
        onError={onBikeRiderError}
      />

      <AttachBikeBatteryModal
        key={attachBikeBattery != null ? `bike-battery-${attachBikeBattery.id}` : "bike-battery-closed"}
        open={attachBikeBattery !== null}
        bike={attachBikeBattery}
        onClose={() => setAttachBikeBattery(null)}
        onSaved={() => {
          reload();
          onBatteryBikeSuccess?.();
        }}
        onError={onBatteryBikeError}
      />

      <AssignCardRiderModal
        key={assignCardRider != null ? `card-rider-${assignCardRider.id}` : "card-rider-closed"}
        open={assignCardRider !== null}
        card={assignCardRider}
        onClose={() => setAssignCardRider(null)}
        onSaved={() => {
          reload();
          onCardRiderSuccess?.();
        }}
        onError={onCardRiderError}
      />

      <WalletTopUpModal
        open={walletTopUp !== null}
        wallet={walletTopUp}
        onClose={() => setWalletTopUp(null)}
        onSaved={() => {
          reload();
          onWalletTopUpSuccess?.();
        }}
        onError={onWalletTopUpError}
      />

      <AgentWalletTopUpModal
        open={agentWalletTopUp !== null}
        target={agentWalletTopUp}
        onClose={() => setAgentWalletTopUp(null)}
        onSaved={() => {
          reload();
          onWalletTopUpSuccess?.();
        }}
        onError={onWalletTopUpError}
      />

      <WalletLedgerModal
        open={walletLedger !== null}
        account={walletLedger}
        onClose={() => setWalletLedger(null)}
      />

      <DirectoryResourcesModal
        open={directoryResources !== null}
        target={directoryResources}
        permissions={sessionPermissions}
        onClose={() => setDirectoryResources(null)}
        onBikeDetail={onDetail ? onDirectoryBikeDetail : undefined}
      />

      <DeleteWalletModal
        open={walletDelete !== null}
        walletId={walletDelete?.id ?? null}
        ownerLabel={walletDelete?.ownerLabel ?? ""}
        onClose={() => setWalletDelete(null)}
        onDeleted={() => {
          reload();
          onWalletDeleteSuccess?.();
        }}
        onError={onWalletDeleteError}
      />

      <ReverseSwapModal
        key={reverseSwapTarget?.id ?? "none"}
        open={reverseSwapTarget !== null}
        target={reverseSwapTarget}
        onClose={() => setReverseSwapTarget(null)}
        onReversed={() => {
          reload();
          onResourceEditSuccess?.();
        }}
        onError={onResourceEditError}
      />

      <CreateSaleModal
        open={inventoryIssue?.mode === "sell-bike"}
        initialBikeId={inventoryIssue?.bikeId ?? null}
        onClose={() => setInventoryIssue(null)}
        onCreated={() => {
          reload();
          onCreateSuccess?.();
        }}
        onError={onCreateError}
      />

      <IssueInventoryModal
        open={inventoryIssue !== null && inventoryIssue.mode !== "sell-bike"}
        target={inventoryIssue}
        onClose={() => setInventoryIssue(null)}
        onSaved={() => {
          reload();
          onAssignSuccess?.();
        }}
        onError={onAssignError}
      />

      <EditResourceModal
        open={resourceEdit !== null}
        target={resourceEdit}
        onClose={() => setResourceEdit(null)}
        onSaved={() => {
          reload();
          onResourceEditSuccess?.();
        }}
        onError={onResourceEditError}
      />

      <EditRolePermissionsModal
        open={rolePermissionsEdit !== null}
        target={rolePermissionsEdit}
        onClose={() => setRolePermissionsEdit(null)}
        onSaved={() => {
          reload();
          onResourceEditSuccess?.();
        }}
        onError={onResourceEditError}
      />

      <DeleteResourceModal
        open={resourceDelete !== null}
        section={resourceDelete?.section ?? null}
        recordId={resourceDelete?.id ?? null}
        row={resourceDelete?.row ?? null}
        onClose={() => setResourceDelete(null)}
        onDeleted={() => {
          reload();
          onResourceDeleteSuccess?.();
        }}
        onError={onResourceDeleteError}
      />
      {confirmElement}
    </>
  );
}
