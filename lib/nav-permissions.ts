import {
  AGENT_NAV_ITEMS,
  MENU_ITEMS,
  NAV_MENU_GROUPS,
  NAV_PRIMARY_ITEMS,
  NAV_SECONDARY_ITEMS,
  OWNER_NAV_ITEMS,
  OWNER_PORTAL_SECTIONS,
  type MenuItem,
  type NavMenuGroup,
  type Section,
} from "./nav";
import { PERMISSIONS } from "./permission-strings";
import type { ResourceSection } from "./resource-create-config";
import { userMayUsePermission } from "./table-row-actions";

/** Permission required to open a nav destination (GET access). `null` = always allowed in staff shell. */
export const SECTION_READ_PERMISSION: Record<Section, string | null> = {
  overview: null,
  topUp: PERMISSIONS.wallets.agentTopup,
  agentTransactions: PERMISSIONS.agents.read,
  myCommissions: PERMISSIONS.wallets.agentTopup,
  riders: PERMISSIONS.riders.read,
  swappers: PERMISSIONS.users.read,
  stations: PERMISSIONS.stations.read,
  warehouses: PERMISSIONS.warehouses.read,
  swaps: PERMISSIONS.swaps.read,
  inventory: PERMISSIONS.inventory.read,
  sales: PERMISSIONS.sales.read,
  batteries: PERMISSIONS.batteries.read,
  bikes: PERMISSIONS.bikes.read,
  owners: PERMISSIONS.owners.read,
  agents: PERMISSIONS.agents.read,
  users: PERMISSIONS.users.read,
  roles: PERMISSIONS.roles.read,
  cards: PERMISSIONS.cards.read,
  wallets: PERMISSIONS.wallets.read,
  companyAccounts: PERMISSIONS.companyAccounts.read,
  revenue: PERMISSIONS.reconciliation.read,
  commissions: PERMISSIONS.reconciliation.read,
  transactionLookup: PERMISSIONS.receipts.read,
  violations: PERMISSIONS.violations.read,
  incidents: PERMISSIONS.incidents.read,
  erasureRequests: PERMISSIONS.system.admin,
  /** Help for everyone; the guide itself lists only the recipes the user can carry out. */
  guide: null,
};

/** Permission required to show the create (+) control for a resource section. */
export const SECTION_WRITE_PERMISSION: Record<ResourceSection, string> = {
  batteries: PERMISSIONS.batteries.write,
  bikes: PERMISSIONS.bikes.write,
  cards: PERMISSIONS.cards.write,
  inventory: PERMISSIONS.inventory.write,
  owners: PERMISSIONS.owners.write,
  agents: PERMISSIONS.agents.write,
  users: PERMISSIONS.users.write,
  roles: PERMISSIONS.roles.write,
  stations: PERMISSIONS.stations.write,
  warehouses: PERMISSIONS.warehouses.write,
  swaps: PERMISSIONS.swaps.write,
  wallets: PERMISSIONS.wallets.write,
  companyAccounts: PERMISSIONS.companyAccounts.write,
  violations: PERMISSIONS.violations.write,
  incidents: PERMISSIONS.incidents.write,
  riders: PERMISSIONS.riders.write,
};

const AGENT_PORTAL_SECTIONS: readonly Section[] = AGENT_NAV_ITEMS.map((item) => item.id);

export function userCanAccessSection(
  section: Section,
  permissions: readonly string[],
  portalUserType?: string | null,
): boolean {
  if (portalUserType === "owner") {
    if (!(OWNER_PORTAL_SECTIONS as readonly Section[]).includes(section)) {
      return false;
    }
  } else if (portalUserType === "agent") {
    if (!AGENT_PORTAL_SECTIONS.includes(section)) {
      return false;
    }
  }

  const required = SECTION_READ_PERMISSION[section];
  if (required === null) {
    return true;
  }
  return userMayUsePermission(permissions, required);
}

export function filterMenuItems<T extends Pick<MenuItem, "id">>(
  items: readonly T[],
  permissions: readonly string[],
  portalUserType?: string | null,
): T[] {
  return items.filter((item) => userCanAccessSection(item.id, permissions, portalUserType));
}

export function filterNavGroups(
  groups: readonly NavMenuGroup[],
  permissions: readonly string[],
  portalUserType?: string | null,
): NavMenuGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: filterMenuItems(group.items, permissions, portalUserType),
    }))
    .filter((group) => group.items.length > 0);
}

const STAFF_NAV_SECTION_ORDER: Section[] = [
  ...NAV_PRIMARY_ITEMS.map((item) => item.id),
  ...NAV_MENU_GROUPS.flatMap((group) => group.items.map((item) => item.id)),
  ...NAV_SECONDARY_ITEMS.map((item) => item.id),
];

const AGENT_NAV_SECTION_ORDER: Section[] = AGENT_NAV_ITEMS.map((item) => item.id);
const OWNER_NAV_SECTION_ORDER: Section[] = OWNER_NAV_ITEMS.map((item) => item.id);

export function firstAccessibleSection(
  permissions: readonly string[],
  options: { agent?: boolean; owner?: boolean } = {},
): Section {
  const order =
    options.owner ? OWNER_NAV_SECTION_ORDER
    : options.agent ? AGENT_NAV_SECTION_ORDER
    : STAFF_NAV_SECTION_ORDER;
  const portalUserType = options.owner ? "owner" : options.agent ? "agent" : null;
  for (const section of order) {
    if (userCanAccessSection(section, permissions, portalUserType)) {
      return section;
    }
  }
  return options.owner ? "overview" : options.agent ? "topUp" : "overview";
}

export function canManageOtherUsers(permissions: readonly string[]): boolean {
  return (
    userMayUsePermission(permissions, PERMISSIONS.users.write) ||
    userMayUsePermission(permissions, PERMISSIONS.system.admin)
  );
}

/** Whether the user may open a company-account transactions sub-route. */
export function userCanAccessCompanyAccountTransactions(permissions: readonly string[]): boolean {
  return userCanAccessSection("companyAccounts", permissions);
}

/** Whether the user may open a station detail sub-route. */
export function userCanAccessStationDetail(permissions: readonly string[]): boolean {
  return userCanAccessSection("stations", permissions);
}

/** Whether the user may open a warehouse detail sub-route (stock + movements need inventory read). */
export function userCanAccessWarehouseDetail(permissions: readonly string[]): boolean {
  return userCanAccessSection("warehouses", permissions) && userCanAccessSection("inventory", permissions);
}

export function sectionWritePermission(section: Section): string | null {
  if (!(section in SECTION_WRITE_PERMISSION)) {
    return null;
  }
  return SECTION_WRITE_PERMISSION[section as ResourceSection];
}

/** All staff menu sections in sidebar order (for tests / diagnostics). */
export const ALL_MENU_SECTIONS: Section[] = MENU_ITEMS.map((item) => item.id);