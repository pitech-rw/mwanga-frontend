const sections = [
  "overview", "topUp", "agentTransactions", "myCommissions", "riders", "swappers", "stations", "warehouses", "swaps", "inventory", "batteries",
  "bikes", "owners", "agents", "users", "erasureRequests", "roles", "cards", "wallets", "companyAccounts", "sales", "revenue", "commissions", "transactionLookup", "violations", "incidents", "guide",
] as const;

const enNav: Record<string, { label: string; eyebrow: string; title: string }> = {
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

const frNav: Record<string, { label: string; eyebrow: string; title: string }> = {
  overview: { label: "Vue d'ensemble", eyebrow: "Opérations", title: "Pilotage des échanges" },
  topUp: { label: "Rechargement", eyebrow: "Agent", title: "Rechargement" },
  agentTransactions: { label: "Mes transactions", eyebrow: "Agent", title: "Mes transactions" },
  myCommissions: { label: "Mes commissions", eyebrow: "Agent", title: "Mes commissions" },
  riders: { label: "Conducteurs", eyebrow: "Personnes", title: "Conducteurs" },
  swappers: { label: "Opérateurs d'échange", eyebrow: "Personnes", title: "Opérateurs d'échange" },
  stations: { label: "Stations", eyebrow: "Réseau", title: "Stations" },
  warehouses: { label: "Entrepôts", eyebrow: "Réseau", title: "Entrepôts" },
  swaps: { label: "Échanges", eyebrow: "Registre", title: "Transactions d'échange" },
  inventory: { label: "Inventaire", eyebrow: "Entrepôt", title: "Stock entrepôt" },
  batteries: { label: "Batteries", eyebrow: "Inventaire", title: "Batteries" },
  bikes: { label: "Motos", eyebrow: "Flotte", title: "Motos" },
  owners: { label: "Propriétaires", eyebrow: "Personnes", title: "Propriétaires de flotte" },
  agents: { label: "Agents", eyebrow: "Flotte", title: "Agents" },
  users: { label: "Utilisateurs", eyebrow: "Administration", title: "Utilisateurs" },
  erasureRequests: { label: "Demandes d'effacement", eyebrow: "Confidentialité", title: "Demandes d'effacement de compte" },
  roles: { label: "Rôles", eyebrow: "Accès", title: "Rôles" },
  cards: { label: "Cartes", eyebrow: "Accès", title: "Cartes NFC" },
  wallets: { label: "Portefeuilles", eyebrow: "Finance", title: "Portefeuilles" },
  companyAccounts: { label: "Comptes société", eyebrow: "Finance", title: "Comptes société" },
  sales: { label: "Ventes", eyebrow: "Finance", title: "Ventes de motos" },
  revenue: { label: "Revenus", eyebrow: "Finance", title: "Revenus des échanges" },
  commissions: { label: "Commissions agents", eyebrow: "Finance", title: "Commissions des agents" },
  transactionLookup: { label: "Recherche de transaction", eyebrow: "Support", title: "Recherche de transaction" },
  violations: { label: "Infractions", eyebrow: "Conformité", title: "Infractions" },
  incidents: { label: "Incidents batterie", eyebrow: "Conformité", title: "Incidents batterie" },
  guide: { label: "Guide d'utilisation", eyebrow: "Aide", title: "Guide d'utilisation" },
};

export function buildNavMessages(map: typeof enNav, french: boolean) {
  const out = {
    "nav.groups.network": french ? "Réseau" : "Network",
    "nav.groups.fleetInventory": french ? "Flotte et inventaire" : "Fleet & inventory",
    "nav.groups.peopleAccess": french ? "Personnes et accès" : "People & access",
    "nav.groups.finance": "Finance",
  } as Record<string, string>;

  for (const id of sections) {
    const n = map[id];
    if (!n) continue;
    out[`nav.${id}.label`] = n.label;
    out[`nav.${id}.eyebrow`] = n.eyebrow;
    out[`nav.${id}.title`] = n.title;
  }
  return out;
}

export const nav = buildNavMessages(enNav, false);
export const navFr = buildNavMessages(frNav, true);