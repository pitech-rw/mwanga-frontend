export type Section =
  | "overview"
  | "topUp"
  | "agentTransactions"
  | "myCommissions"
  | "riders"
  | "swappers"
  | "batteries"
  | "bikes"
  | "cards"
  | "roles"
  | "stations"
  | "warehouses"
  | "swaps"
  | "users"
  | "owners"
  | "agents"
  | "violations"
  | "incidents"
  | "wallets"
  | "companyAccounts"
  | "revenue"
  | "commissions"
  | "transactionLookup"
  | "inventory"
  | "sales"
  | "erasureRequests"
  | "guide";

export type MenuItem = {
  id: Section;
  label: string;
  apiPath: string | null;
  eyebrow: string;
  title: string;
};

export type NavMenuGroupKey = "network" | "fleetInventory" | "peopleAccess" | "finance";

export type NavMenuGroup = {
  /** Stable key for i18n (`nav.groups.*`). */
  groupKey: NavMenuGroupKey;
  label: string;
  items: MenuItem[];
};

const MENU_ITEM_MAP: Record<Section, MenuItem> = {
  overview: {
    id: "overview",
    label: "Overview",
    apiPath: null,
    eyebrow: "Operations",
    title: "Battery swap command",
  },
  topUp: {
    id: "topUp",
    label: "Top up",
    apiPath: null,
    eyebrow: "Agent",
    title: "Top up",
  },
  agentTransactions: {
    id: "agentTransactions",
    label: "My transactions",
    apiPath: "/agents/me/transactions",
    eyebrow: "Agent",
    title: "My transactions",
  },
  myCommissions: {
    id: "myCommissions",
    label: "My commissions",
    apiPath: null,
    eyebrow: "Agent",
    title: "My commissions",
  },
  riders: {
    id: "riders",
    label: "Riders",
    apiPath: "/users/riders",
    eyebrow: "People",
    title: "Riders",
  },
  swappers: {
    id: "swappers",
    label: "Swappers",
    apiPath: "/users/swappers",
    eyebrow: "People",
    title: "Swappers",
  },
  stations: {
    id: "stations",
    label: "Stations",
    apiPath: "/stations",
    eyebrow: "Network",
    title: "Stations",
  },
  warehouses: {
    id: "warehouses",
    label: "Warehouses",
    apiPath: "/warehouses",
    eyebrow: "Network",
    title: "Warehouses",
  },
  swaps: {
    id: "swaps",
    label: "Swaps",
    apiPath: "/swaps",
    eyebrow: "Ledger",
    title: "Swap transactions",
  },
  inventory: {
    id: "inventory",
    label: "Inventory",
    apiPath: "/inventory",
    eyebrow: "Warehouse",
    title: "Warehouse stock",
  },
  batteries: {
    id: "batteries",
    label: "Batteries",
    apiPath: "/batteries",
    eyebrow: "Inventory",
    title: "Batteries",
  },
  bikes: {
    id: "bikes",
    label: "Bikes",
    apiPath: "/bikes",
    eyebrow: "Fleet",
    title: "Bikes",
  },
  owners: {
    id: "owners",
    label: "Owners",
    apiPath: "/owners",
    eyebrow: "People",
    title: "Fleet owners",
  },
  agents: {
    id: "agents",
    label: "Agents",
    apiPath: "/agents",
    eyebrow: "Fleet",
    title: "Agents",
  },
  users: {
    id: "users",
    label: "Users",
    apiPath: "/users",
    eyebrow: "Administration",
    title: "Users",
  },
  roles: {
    id: "roles",
    label: "Roles",
    apiPath: "/roles",
    eyebrow: "Access",
    title: "Roles",
  },
  cards: {
    id: "cards",
    label: "Cards",
    apiPath: "/cards",
    eyebrow: "Access",
    title: "NFC cards",
  },
  wallets: {
    id: "wallets",
    label: "Wallets",
    apiPath: "/wallets",
    eyebrow: "Finance",
    title: "Wallets",
  },
  companyAccounts: {
    id: "companyAccounts",
    label: "Company accounts",
    apiPath: "/company-accounts",
    eyebrow: "Finance",
    title: "Company accounts",
  },
  sales: {
    id: "sales",
    label: "Sales",
    apiPath: "/sales",
    eyebrow: "Sales",
    title: "Bike sales",
  },
  revenue: {
    id: "revenue",
    label: "Revenue",
    apiPath: null,
    eyebrow: "Finance",
    title: "Swap revenue",
  },
  commissions: {
    id: "commissions",
    label: "Agent commissions",
    apiPath: null,
    eyebrow: "Finance",
    title: "Agent commissions",
  },
  transactionLookup: {
    id: "transactionLookup",
    label: "Transaction lookup",
    apiPath: null,
    eyebrow: "Support",
    title: "Transaction lookup",
  },
  violations: {
    id: "violations",
    label: "Violations",
    apiPath: "/violations",
    eyebrow: "Compliance",
    title: "Violations",
  },
  incidents: {
    id: "incidents",
    label: "Battery incidents",
    apiPath: "/incidents",
    eyebrow: "Compliance",
    title: "Battery incidents",
  },
  erasureRequests: {
    id: "erasureRequests",
    label: "Erasure requests",
    apiPath: null,
    eyebrow: "Privacy",
    title: "Account erasure requests",
  },
  guide: {
    id: "guide",
    label: "User guide",
    apiPath: null,
    eyebrow: "Help",
    title: "User guide",
  },
};

/** Top-level destinations (ungrouped) — common SaaS pattern for home / dashboard. */
export const NAV_PRIMARY_ITEMS: MenuItem[] = [MENU_ITEM_MAP.overview];

/** Collapsible sections — multi-item groups only (no single-link sections). */
const NAV_GROUP_SECTIONS: { groupKey: NavMenuGroupKey; label: string; sections: Section[] }[] = [
  { groupKey: "network", label: "Network", sections: ["stations", "swaps"] },
  {
    groupKey: "fleetInventory",
    label: "Fleet & inventory",
    sections: ["warehouses", "inventory", "batteries", "bikes", "agents"],
  },
  {
    groupKey: "peopleAccess",
    label: "People & access",
    sections: ["users", "riders", "swappers", "owners", "erasureRequests", "roles", "cards"],
  },
  {
    groupKey: "finance",
    label: "Finance",
    sections: ["transactionLookup", "sales", "wallets", "companyAccounts", "revenue", "commissions"],
  },
];

export const NAV_MENU_GROUPS: NavMenuGroup[] = NAV_GROUP_SECTIONS.map(({ groupKey, label, sections }) => ({
  groupKey,
  label,
  items: sections.map((id) => MENU_ITEM_MAP[id]),
}));

/** Pinned below groups — infrequent / compliance items and help, without a noisy header. */
export const NAV_SECONDARY_ITEMS: MenuItem[] = [MENU_ITEM_MAP.incidents, MENU_ITEM_MAP.violations, MENU_ITEM_MAP.guide];

export const MENU_ITEMS: MenuItem[] = [
  ...NAV_PRIMARY_ITEMS,
  ...NAV_MENU_GROUPS.flatMap((group) => group.items),
  ...NAV_SECONDARY_ITEMS,
];

export const API_MENU_ITEMS = MENU_ITEMS.filter((item): item is MenuItem & { apiPath: string } => item.apiPath !== null);

export function getMenuItem(section: Section): MenuItem {
  return MENU_ITEM_MAP[section] ?? MENU_ITEM_MAP.overview;
}

/** Agent mobile / field app — no operations dashboard. */
export const AGENT_NAV_ITEMS: MenuItem[] = [
  MENU_ITEM_MAP.topUp,
  MENU_ITEM_MAP.agentTransactions,
  MENU_ITEM_MAP.myCommissions,
  MENU_ITEM_MAP.riders,
  MENU_ITEM_MAP.owners,
  MENU_ITEM_MAP.guide,
];

export const AGENT_API_MENU_ITEMS = AGENT_NAV_ITEMS.filter(
  (item): item is MenuItem & { apiPath: string } => item.apiPath !== null,
);

/** Fleet owner portal — scoped fleet bikes, riders, wallet, and the bikes they bought. */
export const OWNER_NAV_ITEMS: MenuItem[] = [
  MENU_ITEM_MAP.overview,
  MENU_ITEM_MAP.bikes,
  MENU_ITEM_MAP.riders,
  MENU_ITEM_MAP.wallets,
  MENU_ITEM_MAP.sales,
  MENU_ITEM_MAP.guide,
];

export const OWNER_PORTAL_SECTIONS = OWNER_NAV_ITEMS.map((item) => item.id);

export const OWNER_API_MENU_ITEMS = OWNER_NAV_ITEMS.filter(
  (item): item is MenuItem & { apiPath: string } => item.apiPath !== null,
);
