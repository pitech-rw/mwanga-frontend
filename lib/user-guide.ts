import { NAV_MENU_GROUPS, type NavMenuGroupKey, type Section } from "./nav";
import { userCanAccessSection } from "./nav-permissions";
import { PERMISSIONS } from "./permission-strings";
import { userMayUsePermission } from "./table-row-actions";

/**
 * In-app user guide: step-by-step recipes for end users.
 *
 * This file says where each recipe happens and who may follow it; the words live in
 * `messages/sections/guide-en.ts` and `guide-fr.ts`. A recipe is listed only when the
 * user can open its screen and holds the permissions its steps need, so everyone sees
 * the work they can do and nothing else.
 */

export type GuidePortal = "staff" | "agent" | "owner";

export const GUIDE_TOPICS = ["people", "stock", "sales", "agents", "agentWork", "reports", "compliance", "fleet"] as const;

export type GuideTopic = (typeof GUIDE_TOPICS)[number];

export const GUIDE_RECIPE_IDS = [
  "create-user",
  "register-rider",
  "register-owner",
  "deactivate-user",
  "reactivate-user",
  "block-card",
  "add-warehouse",
  "add-station",
  "receive-bike",
  "receive-battery",
  "sell-bike",
  "record-payment",
  "hand-over",
  "cancel-sale",
  "register-agent",
  "fund-agent-float",
  "agent-top-up",
  "agent-day",
  "lookup-transaction",
  "swap-revenue",
  "agent-commissions",
  "report-incident",
  "review-incident",
  "log-violation",
  "owner-fleet",
  "owner-wallet",
  "owner-purchases",
] as const;

export type GuideRecipeId = (typeof GUIDE_RECIPE_IDS)[number];

/**
 * The words of one recipe. `**text**` marks a label as it appears on screen (shown in bold).
 * Write for the person doing the job: screen names and buttons, never permissions or codes.
 */
export type GuideRecipeText = {
  title: string;
  /** One line under the title, saying what the recipe achieves. */
  summary: string;
  before?: readonly string[];
  steps: readonly string[];
  result?: string;
  tips?: readonly string[];
};

export type GuideRecipeDef = {
  id: GuideRecipeId;
  topic: GuideTopic;
  /** The screen the work is done on; the recipe links to it. */
  section: Section;
  /** Permissions the steps need beyond opening the screen (all of them). */
  requires?: readonly string[];
  /** Sign-in shells that list the recipe. Default: staff only. */
  portals?: readonly GuidePortal[];
  /** Recipes to read next, shown as links when the user can see them. */
  related?: readonly GuideRecipeId[];
};

export const GUIDE_RECIPES: readonly GuideRecipeDef[] = [
  { id: "create-user", topic: "people", section: "users", requires: [PERMISSIONS.users.write], related: ["register-rider", "register-owner", "register-agent"] },
  {
    id: "register-rider",
    topic: "people",
    section: "riders",
    requires: [PERMISSIONS.riders.write],
    portals: ["staff", "agent"],
    related: ["create-user", "register-owner"],
  },
  {
    id: "register-owner",
    topic: "people",
    section: "owners",
    requires: [PERMISSIONS.owners.write],
    portals: ["staff", "agent"],
    related: ["create-user", "sell-bike"],
  },
  { id: "deactivate-user", topic: "people", section: "users", requires: [PERMISSIONS.users.delete], related: ["reactivate-user"] },
  { id: "reactivate-user", topic: "people", section: "users", requires: [PERMISSIONS.users.write], related: ["deactivate-user"] },
  { id: "block-card", topic: "people", section: "cards", requires: [PERMISSIONS.cards.write] },

  { id: "add-warehouse", topic: "stock", section: "warehouses", requires: [PERMISSIONS.warehouses.write], related: ["receive-bike", "receive-battery"] },
  { id: "add-station", topic: "stock", section: "stations", requires: [PERMISSIONS.stations.write], related: ["receive-battery"] },
  { id: "receive-bike", topic: "stock", section: "inventory", requires: [PERMISSIONS.inventory.write], related: ["add-warehouse", "sell-bike"] },
  { id: "receive-battery", topic: "stock", section: "inventory", requires: [PERMISSIONS.inventory.write], related: ["add-warehouse", "add-station"] },

  { id: "sell-bike", topic: "sales", section: "sales", requires: [PERMISSIONS.sales.write], related: ["register-owner", "receive-bike", "record-payment"] },
  { id: "record-payment", topic: "sales", section: "sales", requires: [PERMISSIONS.sales.write], related: ["hand-over"] },
  { id: "hand-over", topic: "sales", section: "sales", requires: [PERMISSIONS.sales.handover], related: ["record-payment", "cancel-sale"] },
  { id: "cancel-sale", topic: "sales", section: "sales", requires: [PERMISSIONS.sales.cancel] },

  { id: "register-agent", topic: "agents", section: "agents", requires: [PERMISSIONS.agents.write], related: ["create-user", "fund-agent-float"] },
  { id: "fund-agent-float", topic: "agents", section: "agents", requires: [PERMISSIONS.wallets.credit], related: ["register-agent"] },

  { id: "agent-top-up", topic: "agentWork", section: "topUp", portals: ["agent"], related: ["agent-day"] },
  { id: "agent-day", topic: "agentWork", section: "agentTransactions", portals: ["agent"], related: ["agent-top-up"] },

  { id: "lookup-transaction", topic: "reports", section: "transactionLookup" },
  { id: "swap-revenue", topic: "reports", section: "revenue" },
  { id: "agent-commissions", topic: "reports", section: "commissions" },

  { id: "report-incident", topic: "compliance", section: "incidents", requires: [PERMISSIONS.incidents.write] },
  { id: "review-incident", topic: "compliance", section: "incidents", requires: [PERMISSIONS.incidents.review] },
  { id: "log-violation", topic: "compliance", section: "violations", requires: [PERMISSIONS.violations.write] },

  { id: "owner-fleet", topic: "fleet", section: "bikes", portals: ["owner"], related: ["owner-wallet"] },
  { id: "owner-wallet", topic: "fleet", section: "wallets", portals: ["owner"], related: ["owner-purchases"] },
  { id: "owner-purchases", topic: "fleet", section: "sales", portals: ["owner"], related: ["owner-wallet"] },
];

export function guidePortalFor(userType: string | null | undefined): GuidePortal {
  return userType === "agent" ? "agent" : userType === "owner" ? "owner" : "staff";
}

/** The recipes this user can follow, in guide order. */
export function visibleGuideRecipes(permissions: readonly string[], portal: GuidePortal): GuideRecipeDef[] {
  const portalUserType = portal === "staff" ? null : portal;
  return GUIDE_RECIPES.filter(
    (recipe) =>
      (recipe.portals ?? ["staff"]).includes(portal) &&
      userCanAccessSection(recipe.section, permissions, portalUserType) &&
      (recipe.requires ?? []).every((permission) => userMayUsePermission(permissions, permission)),
  );
}

/** The staff menu group a section sits in, for the "Menu: group › item" line. `null` for ungrouped items. */
export function navGroupOf(section: Section): NavMenuGroupKey | null {
  return NAV_MENU_GROUPS.find((group) => group.items.some((item) => item.id === section))?.groupKey ?? null;
}

/** Lower-case, accent-free text, so "vehicule" finds "véhicule". */
export function foldForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
