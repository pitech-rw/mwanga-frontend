import { batteryIsNonAssignable, batteryMayBeAssigned } from "./battery-status";
import { PERMISSIONS } from "./permission-strings";
import type { ResourceSection } from "./resource-create-config";
import type { Section } from "./nav";
import {
  agentDirectoryLedgerTargetFromRow,
  agentDirectoryTopUpTargetFromRow,
  agentFloatTopUpTargetFromRow,
} from "./wallet-row-helpers";
import type { MessageKey, TranslateFn } from "./i18n/translate";

/**
 * Row-level actions for API resource tables. Permission strings match
 * `server/src/auth/permission-catalog.ts` (e.g. batteries:write).
 */
export const TABLE_ROW_ACTION_IDS = {
  attachBatteryStation: "attach-battery-station",
  attachBatteryBike: "attach-battery-bike",
  attachBikeBattery: "attach-bike-battery",
  attachBikeRider: "attach-bike-rider",
  assignCardRider: "assign-card-rider",
  blockCard: "block-card",
  unblockCard: "unblock-card",
  unlinkCard: "unlink-card",
  assignSwapperStation: "assign-swapper-station",
  assignStationSwapper: "assign-station-swapper",
  assignRiderFleetOwner: "assign-rider-fleet-owner",
  associateOwnerRider: "associate-owner-rider",
  walletTopUp: "wallet-top-up",
  walletLedger: "wallet-ledger",
  companyAccountLedger: "company-account-ledger",
  stationOpen: "station-open",
  warehouseOpen: "warehouse-open",
  walletDelete: "wallet-delete",
  resourceEdit: "resource-edit",
  resourceDelete: "resource-delete",
  rolePermissions: "role-permissions",
  operateSwap: "operate-swap",
  reverseSwap: "reverse-swap",
  sellInventoryBike: "sell-inventory-bike",
  issueInventoryBatteryStation: "issue-inventory-battery-station",
  issueInventoryBatteryBike: "issue-inventory-battery-bike",
  sendBatteryToInventory: "send-battery-to-inventory",
  viewDirectoryResources: "view-directory-resources",
} as const;

export type TableRowActionId = (typeof TABLE_ROW_ACTION_IDS)[keyof typeof TABLE_ROW_ACTION_IDS];

export type TableRowActionDef = {
  id: TableRowActionId;
  label: string;
  /** Required to show the control; `system:admin` implies all actions. */
  permission: string;
  /** When set, the button is only shown for rows where this returns true. */
  visibleForRow?: (row: Record<string, unknown>) => boolean;
};

const genericEdit = (permission: string): TableRowActionDef => ({
  id: TABLE_ROW_ACTION_IDS.resourceEdit,
  label: "Edit",
  permission,
});

const genericDelete = (permission: string): TableRowActionDef => ({
  id: TABLE_ROW_ACTION_IDS.resourceDelete,
  label: "Delete",
  permission,
});

/** All defined row actions per section (source of truth for “possible” actions). */
function batteryHasStation(row: Record<string, unknown>): boolean {
  return (
    row.stationId != null || (row.station != null && typeof row.station === "object")
  );
}

function batteryHasBike(row: Record<string, unknown>): boolean {
  return row.bike != null && typeof row.bike === "object";
}

function batteryRowStatus(row: Record<string, unknown>): string | undefined {
  if (typeof row.status === "string") {
    return row.status;
  }
  const battery = row.battery;
  if (battery != null && typeof battery === "object") {
    const nested = (battery as Record<string, unknown>).status;
    return typeof nested === "string" ? nested : undefined;
  }
  return undefined;
}

function batteryRowAssignable(row: Record<string, unknown>): boolean {
  return batteryMayBeAssigned(batteryRowStatus(row));
}

function batteryDeployedNonAssignable(row: Record<string, unknown>): boolean {
  return (
    batteryIsNonAssignable(batteryRowStatus(row)) && (batteryHasStation(row) || batteryHasBike(row))
  );
}

function bikeHasFleetOwner(row: Record<string, unknown>): boolean {
  return row.ownerId != null || (row.owner != null && typeof row.owner === "object");
}

function bikeHasInstalledPack(row: Record<string, unknown>): boolean {
  return row.currentBatteryId != null || (row.currentBattery != null && typeof row.currentBattery === "object");
}

export const TABLE_ROW_ACTIONS_BY_SECTION: Record<ResourceSection, readonly TableRowActionDef[]> = {
  inventory: [
    {
      // Stock bikes reach owners only through a sale (recorded, paid, then handed over).
      id: TABLE_ROW_ACTION_IDS.sellInventoryBike,
      label: "Sell bike",
      permission: PERMISSIONS.sales.write,
      visibleForRow: (row) => row.kind === "bike",
    },
    {
      id: TABLE_ROW_ACTION_IDS.issueInventoryBatteryStation,
      label: "Issue to station",
      permission: PERMISSIONS.inventory.write,
      visibleForRow: (row) => row.kind === "battery" && batteryRowAssignable(row),
    },
    {
      id: TABLE_ROW_ACTION_IDS.issueInventoryBatteryBike,
      label: "Issue to bike",
      permission: PERMISSIONS.inventory.write,
      visibleForRow: (row) => row.kind === "battery" && batteryRowAssignable(row),
    },
    genericEdit(PERMISSIONS.inventory.write),
    genericDelete(PERMISSIONS.inventory.delete),
  ],
  batteries: [
    {
      id: TABLE_ROW_ACTION_IDS.attachBatteryStation,
      label: "Attach to station",
      permission: PERMISSIONS.batteries.write,
      visibleForRow: (row) =>
        !batteryHasBike(row) && !batteryHasStation(row) && batteryRowAssignable(row),
    },
    {
      id: TABLE_ROW_ACTION_IDS.attachBatteryBike,
      label: "Attach to bike",
      permission: PERMISSIONS.batteries.write,
      visibleForRow: (row) =>
        !batteryHasBike(row) && !batteryHasStation(row) && batteryRowAssignable(row),
    },
    {
      id: TABLE_ROW_ACTION_IDS.sendBatteryToInventory,
      label: "Send to inventory",
      permission: PERMISSIONS.inventory.write,
      visibleForRow: (row) => batteryDeployedNonAssignable(row),
    },
    genericEdit(PERMISSIONS.batteries.write),
  ],
  owners: [
    {
      id: TABLE_ROW_ACTION_IDS.walletTopUp,
      label: "Top up",
      permission: PERMISSIONS.wallets.agentTopup,
      visibleForRow: (row) =>
        agentDirectoryTopUpTargetFromRow({ ...row, directoryKind: "owner" }) != null,
    },
    {
      id: TABLE_ROW_ACTION_IDS.walletLedger,
      label: "Ledger",
      permission: PERMISSIONS.wallets.read,
      visibleForRow: (row) =>
        agentDirectoryLedgerTargetFromRow({ ...row, directoryKind: "owner" }) != null,
    },
    {
      id: TABLE_ROW_ACTION_IDS.associateOwnerRider,
      label: "Associate rider",
      permission: PERMISSIONS.users.write,
    },
    {
      id: TABLE_ROW_ACTION_IDS.viewDirectoryResources,
      label: "View resources",
      permission: PERMISSIONS.bikes.read,
    },
    genericEdit(PERMISSIONS.owners.write),
    genericDelete(PERMISSIONS.owners.delete),
  ],
  riders: [
    {
      id: TABLE_ROW_ACTION_IDS.walletTopUp,
      label: "Top up",
      permission: PERMISSIONS.wallets.agentTopup,
      visibleForRow: (row) => agentDirectoryTopUpTargetFromRow(row) != null,
    },
    {
      id: TABLE_ROW_ACTION_IDS.walletLedger,
      label: "Ledger",
      permission: PERMISSIONS.wallets.read,
      visibleForRow: (row) => agentDirectoryLedgerTargetFromRow(row) != null,
    },
    {
      id: TABLE_ROW_ACTION_IDS.viewDirectoryResources,
      label: "View resources",
      permission: PERMISSIONS.bikes.read,
    },
  ],
  agents: [
    {
      id: TABLE_ROW_ACTION_IDS.walletTopUp,
      label: "Add float",
      permission: PERMISSIONS.wallets.credit,
      visibleForRow: (row) => agentFloatTopUpTargetFromRow(row) != null,
    },
    genericEdit(PERMISSIONS.agents.write),
    genericDelete(PERMISSIONS.agents.delete),
  ],
  bikes: [
    {
      id: TABLE_ROW_ACTION_IDS.attachBikeBattery,
      label: "Attach battery",
      permission: PERMISSIONS.bikes.write,
      visibleForRow: (row) => bikeHasFleetOwner(row) && !bikeHasInstalledPack(row),
    },
    {
      id: TABLE_ROW_ACTION_IDS.attachBikeRider,
      label: "Assign rider",
      permission: PERMISSIONS.bikes.write,
    },
    genericEdit(PERMISSIONS.bikes.write),
  ],
  cards: [
    {
      id: TABLE_ROW_ACTION_IDS.assignCardRider,
      label: "Assign rider",
      permission: PERMISSIONS.cards.write,
      visibleForRow: (row) => row.userId == null,
    },
    {
      id: TABLE_ROW_ACTION_IDS.assignCardRider,
      label: "Re-assign",
      permission: PERMISSIONS.cards.write,
      visibleForRow: (row) => typeof row.userId === "number",
    },
    {
      id: TABLE_ROW_ACTION_IDS.unlinkCard,
      label: "Unlink rider",
      permission: PERMISSIONS.cards.write,
      visibleForRow: (row) => typeof row.userId === "number",
    },
    {
      id: TABLE_ROW_ACTION_IDS.blockCard,
      label: "Block",
      permission: PERMISSIONS.cards.write,
      visibleForRow: (row) => row.status !== "blocked",
    },
    {
      id: TABLE_ROW_ACTION_IDS.unblockCard,
      label: "Unblock",
      permission: PERMISSIONS.cards.write,
      visibleForRow: (row) => row.status === "blocked",
    },
    genericEdit(PERMISSIONS.cards.write),
    genericDelete(PERMISSIONS.cards.delete),
  ],
  roles: [
    {
      id: TABLE_ROW_ACTION_IDS.rolePermissions,
      label: "Permissions",
      permission: PERMISSIONS.roles.write,
    },
    genericEdit(PERMISSIONS.roles.write),
    genericDelete(PERMISSIONS.roles.delete),
  ],
  stations: [
    {
      id: TABLE_ROW_ACTION_IDS.stationOpen,
      label: "Open station",
      permission: PERMISSIONS.stations.read,
    },
    {
      id: TABLE_ROW_ACTION_IDS.assignStationSwapper,
      label: "Assign swapper",
      permission: PERMISSIONS.users.write,
    },
    genericEdit(PERMISSIONS.stations.write),
    genericDelete(PERMISSIONS.stations.delete),
  ],
  warehouses: [
    {
      id: TABLE_ROW_ACTION_IDS.warehouseOpen,
      label: "Open warehouse",
      permission: PERMISSIONS.inventory.read,
    },
    genericEdit(PERMISSIONS.warehouses.write),
    genericDelete(PERMISSIONS.warehouses.delete),
  ],
  swaps: [
    {
      id: TABLE_ROW_ACTION_IDS.operateSwap,
      label: "Continue swap",
      permission: PERMISSIONS.swaps.operate,
      visibleForRow: (row) => {
        const status = typeof row.status === "string" ? row.status : "";
        return status === "assigned";
      },
    },
    {
      // Matches the server's refund rule: completed, fee captured, fee > 0.
      id: TABLE_ROW_ACTION_IDS.reverseSwap,
      label: "Reverse",
      permission: PERMISSIONS.swaps.override,
      visibleForRow: (row) =>
        row.status === "completed" && row.paymentStatus === "captured" && Number(row.fee) > 0,
    },
    // Swap transactions are immutable records: no edit or delete.
  ],
  users: [
    {
      id: TABLE_ROW_ACTION_IDS.assignSwapperStation,
      label: "Assign station",
      permission: PERMISSIONS.users.write,
      visibleForRow: (row) => row.type === "swapper" && row.isActive !== false,
    },
    {
      id: TABLE_ROW_ACTION_IDS.assignRiderFleetOwner,
      label: "Assign fleet owner",
      permission: PERMISSIONS.users.write,
      visibleForRow: (row) => row.type === "rider" && row.isActive !== false,
    },
    genericEdit(PERMISSIONS.users.write),
    {
      ...genericDelete(PERMISSIONS.users.delete),
      label: "Deactivate",
      visibleForRow: (row) => row.isActive !== false,
    },
  ],
  violations: [genericEdit(PERMISSIONS.violations.write), genericDelete(PERMISSIONS.violations.delete)],
  incidents: [],
  wallets: [
    {
      id: TABLE_ROW_ACTION_IDS.walletTopUp,
      label: "Top up",
      permission: PERMISSIONS.wallets.credit,
    },
    {
      id: TABLE_ROW_ACTION_IDS.walletLedger,
      label: "Ledger",
      permission: PERMISSIONS.wallets.read,
    },
    {
      id: TABLE_ROW_ACTION_IDS.walletDelete,
      label: "Delete wallet",
      permission: PERMISSIONS.wallets.delete,
    },
  ],
  companyAccounts: [
    {
      id: TABLE_ROW_ACTION_IDS.companyAccountLedger,
      label: "Transactions",
      permission: PERMISSIONS.companyAccounts.read,
    },
  ],
};

const ADMIN = "system:admin";

export function userMayUsePermission(permissions: readonly string[], required: string): boolean {
  if (permissions.includes(ADMIN)) {
    return true;
  }

  return permissions.includes(required);
}

/** Returns which row actions the current user may see for this section (from registry + permissions). */
export function getAvailableRowActions(section: Section, permissions: readonly string[]): TableRowActionDef[] {
  if (
    section === "overview" ||
    section === "topUp" ||
    section === "agentTransactions" ||
    section === "erasureRequests" ||
    section === "revenue" ||
    section === "swappers" ||
    section === "sales"
  ) {
    return [];
  }

  const defs = TABLE_ROW_ACTIONS_BY_SECTION[section];
  return defs.filter((def: TableRowActionDef) => userMayUsePermission(permissions, def.permission));
}

/** Actions applicable to one row (used by table menus and the record detail dialog). */
export function getRowActionsForRecord(
  section: Section,
  permissions: readonly string[],
  row: Record<string, unknown>,
): TableRowActionDef[] {
  return getAvailableRowActions(section, permissions).filter(
    (def) => !def.visibleForRow || def.visibleForRow(row),
  );
}

const ROW_ACTION_MESSAGE_KEYS: Partial<Record<TableRowActionId, MessageKey>> = {
  [TABLE_ROW_ACTION_IDS.resourceEdit]: "actions.row.edit",
  [TABLE_ROW_ACTION_IDS.resourceDelete]: "actions.row.delete",
  [TABLE_ROW_ACTION_IDS.attachBatteryStation]: "actions.row.attachBatteryStation",
  [TABLE_ROW_ACTION_IDS.attachBatteryBike]: "actions.row.attachBatteryBike",
  [TABLE_ROW_ACTION_IDS.attachBikeBattery]: "actions.row.attachBikeBattery",
  [TABLE_ROW_ACTION_IDS.attachBikeRider]: "actions.row.attachBikeRider",
  [TABLE_ROW_ACTION_IDS.assignCardRider]: "actions.row.assignCardRider",
  [TABLE_ROW_ACTION_IDS.blockCard]: "actions.row.blockCard",
  [TABLE_ROW_ACTION_IDS.unblockCard]: "actions.row.unblockCard",
  [TABLE_ROW_ACTION_IDS.unlinkCard]: "actions.row.unlinkCard",
  [TABLE_ROW_ACTION_IDS.associateOwnerRider]: "actions.row.associateOwnerRider",
  [TABLE_ROW_ACTION_IDS.walletTopUp]: "actions.row.walletTopUp",
  [TABLE_ROW_ACTION_IDS.walletLedger]: "actions.row.walletLedger",
  [TABLE_ROW_ACTION_IDS.companyAccountLedger]: "actions.row.companyAccountLedger",
  [TABLE_ROW_ACTION_IDS.stationOpen]: "actions.row.stationOpen",
  [TABLE_ROW_ACTION_IDS.warehouseOpen]: "actions.row.warehouseOpen",
  [TABLE_ROW_ACTION_IDS.walletDelete]: "actions.row.walletDelete",
  [TABLE_ROW_ACTION_IDS.assignSwapperStation]: "actions.row.assignSwapperStation",
  [TABLE_ROW_ACTION_IDS.assignStationSwapper]: "actions.row.assignStationSwapper",
  [TABLE_ROW_ACTION_IDS.assignRiderFleetOwner]: "actions.row.assignRiderFleetOwner",
  [TABLE_ROW_ACTION_IDS.sellInventoryBike]: "actions.row.sellInventoryBike",
  [TABLE_ROW_ACTION_IDS.issueInventoryBatteryStation]: "actions.row.issueInventoryBatteryStation",
  [TABLE_ROW_ACTION_IDS.issueInventoryBatteryBike]: "actions.row.issueInventoryBatteryBike",
  [TABLE_ROW_ACTION_IDS.sendBatteryToInventory]: "actions.row.sendBatteryToInventory",
  [TABLE_ROW_ACTION_IDS.rolePermissions]: "actions.row.rolePermissions",
  [TABLE_ROW_ACTION_IDS.viewDirectoryResources]: "actions.row.viewDirectoryResources",
  [TABLE_ROW_ACTION_IDS.operateSwap]: "actions.row.operateSwap",
  [TABLE_ROW_ACTION_IDS.reverseSwap]: "actions.row.reverseSwap",
};

export function localizeRowActions(
  defs: readonly TableRowActionDef[],
  t: TranslateFn,
  section?: Section,
): TableRowActionDef[] {
  return defs.map((def) => {
    let key = ROW_ACTION_MESSAGE_KEYS[def.id];
    if (def.id === TABLE_ROW_ACTION_IDS.walletTopUp && def.label === "Add float") {
      key = "actions.row.addFloat";
    }
    if (def.id === TABLE_ROW_ACTION_IDS.assignCardRider && def.label === "Re-assign") {
      key = "actions.row.reassignCardRider";
    }
    if (def.id === TABLE_ROW_ACTION_IDS.resourceDelete && section === "users" && def.label === "Deactivate") {
      key = "actions.row.deactivate";
    }
    if (!key) {
      return def;
    }
    return { ...def, label: t(key) };
  });
}
