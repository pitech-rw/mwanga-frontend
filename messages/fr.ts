import { commonFr } from "./sections/common";
import { buildNavMessages } from "./sections/nav";
import { createFr } from "./sections/create-fr";
import { fieldsFr } from "./sections/fields-fr";
import { miscFr } from "./sections/misc-fr";
import { modalsFr } from "./sections/modals-fr";
import { errorsServerFr } from "./sections/errors-server-fr";
import { erasureFr } from "./sections/erasure-fr";
import { legalFr } from "./sections/legal-fr";
import { revenueFr } from "./sections/revenue-fr";
import { commissionsFr } from "./sections/commissions-fr";
import { periodFr } from "./sections/period-fr";
import { swappersFr } from "./sections/swappers-fr";
import { salesFr } from "./sections/sales-fr";
import { bikesFr } from "./sections/bikes-fr";
import { lookupFr } from "./sections/lookup-fr";
import { dashboardFr } from "./sections/dashboard-fr";
import { guideFr } from "./sections/guide-fr";

const frNavData = {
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

export const fr = {
  ...commonFr,
  ...buildNavMessages(frNavData, true),
  ...createFr,
  ...fieldsFr,
  ...miscFr,
  ...modalsFr,
  ...errorsServerFr,
  ...erasureFr,
  ...legalFr,
  ...revenueFr,
  ...commissionsFr,
  ...periodFr,
  ...swappersFr,
  ...salesFr,
  ...bikesFr,
  ...lookupFr,
  ...dashboardFr,
  ...guideFr,
} as const;