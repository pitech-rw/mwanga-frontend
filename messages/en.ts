import { common } from "./sections/common";
import { buildNavMessages } from "./sections/nav";
import { createEn } from "./sections/create-en";
import { fieldsEn } from "./sections/fields-en";
import { miscEn } from "./sections/misc-en";
import { modalsEn } from "./sections/modals-en";
import { errorsServerEn } from "./sections/errors-server-en";
import { erasureEn } from "./sections/erasure-en";
import { legalEn } from "./sections/legal-en";
import { revenueEn } from "./sections/revenue-en";
import { commissionsEn } from "./sections/commissions-en";
import { periodEn } from "./sections/period-en";
import { swappersEn } from "./sections/swappers-en";
import { salesEn } from "./sections/sales-en";
import { bikesEn } from "./sections/bikes-en";
import { lookupEn } from "./sections/lookup-en";
import { dashboardEn } from "./sections/dashboard-en";
import { guideEn } from "./sections/guide-en";

const enNavData = {
  overview: { label: "Overview", eyebrow: "Operations", title: "Battery swap command" },
  topUp: { label: "Top up", eyebrow: "Agent", title: "Top up" },
  agentTransactions: { label: "My transactions", eyebrow: "Agent", title: "My transactions" },
  myCommissions: { label: "My commissions", eyebrow: "Agent", title: "My commissions" },
  riders: { label: "Riders", eyebrow: "People", title: "Riders" },
  swappers: { label: "Swappers", eyebrow: "People", title: "Swappers" },
  stations: { label: "Stations", eyebrow: "Network", title: "Stations" },
  warehouses: { label: "Warehouses", eyebrow: "Network", title: "Warehouses" },
  swaps: { label: "Swaps", eyebrow: "Ledger", title: "Swap transactions" },
  inventory: { label: "Inventory", eyebrow: "Warehouse", title: "Warehouse stock" },
  batteries: { label: "Batteries", eyebrow: "Inventory", title: "Batteries" },
  bikes: { label: "Bikes", eyebrow: "Fleet", title: "Bikes" },
  owners: { label: "Owners", eyebrow: "People", title: "Fleet owners" },
  agents: { label: "Agents", eyebrow: "Fleet", title: "Agents" },
  users: { label: "Users", eyebrow: "Administration", title: "Users" },
  erasureRequests: { label: "Erasure requests", eyebrow: "Privacy", title: "Account erasure requests" },
  roles: { label: "Roles", eyebrow: "Access", title: "Roles" },
  cards: { label: "Cards", eyebrow: "Access", title: "NFC cards" },
  wallets: { label: "Wallets", eyebrow: "Finance", title: "Wallets" },
  companyAccounts: { label: "Company accounts", eyebrow: "Finance", title: "Company accounts" },
  sales: { label: "Sales", eyebrow: "Finance", title: "Bike sales" },
  revenue: { label: "Revenue", eyebrow: "Finance", title: "Swap revenue" },
  commissions: { label: "Agent commissions", eyebrow: "Finance", title: "Agent commissions" },
  transactionLookup: { label: "Transaction lookup", eyebrow: "Support", title: "Transaction lookup" },
  violations: { label: "Violations", eyebrow: "Compliance", title: "Violations" },
  incidents: { label: "Battery incidents", eyebrow: "Compliance", title: "Battery incidents" },
  guide: { label: "User guide", eyebrow: "Help", title: "User guide" },
};

export const en = {
  ...common,
  ...buildNavMessages(enNavData, false),
  ...createEn,
  ...fieldsEn,
  ...miscEn,
  ...modalsEn,
  ...errorsServerEn,
  ...erasureEn,
  ...legalEn,
  ...revenueEn,
  ...commissionsEn,
  ...periodEn,
  ...swappersEn,
  ...salesEn,
  ...bikesEn,
  ...lookupEn,
  ...dashboardEn,
  ...guideEn,
} as const;