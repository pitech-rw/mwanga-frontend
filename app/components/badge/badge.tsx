"use client";

import { translateEnum } from "../../../lib/i18n/translate";
import { useLocale } from "../misc/locale";

/** Canonical user-type slug -> badge tone. Covers table values and wallet holder labels. */
const userTypeTone: Record<string, { tone: string; labelSlug: string }> = {
  admin: { tone: "type-admin", labelSlug: "admin" },
  office: { tone: "type-office", labelSlug: "office" },
  office_manager: { tone: "type-manager", labelSlug: "office_manager" },
  "office manager": { tone: "type-manager", labelSlug: "office_manager" },
  sales_manager: { tone: "type-manager", labelSlug: "sales_manager" },
  swapper: { tone: "type-swapper", labelSlug: "swapper" },
  agent: { tone: "type-agent", labelSlug: "agent" },
  owner: { tone: "type-owner", labelSlug: "owner" },
  fleet_owner: { tone: "type-owner", labelSlug: "owner" },
  "fleet owner": { tone: "type-owner", labelSlug: "owner" },
  rider: { tone: "type-rider", labelSlug: "rider" },
  viewer: { tone: "type-viewer", labelSlug: "viewer" },
};

export function userTypeBadge(status: string): { tone: string; labelSlug: string } | null {
  const key = status.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  const spaced = userTypeTone[key];
  if (spaced) {
    return spaced;
  }
  return userTypeTone[key.replace(/ /g, "_")] ?? null;
}

const toneByStatus: Record<string, string> = {
  available: "charge",
  active: "charge",
  online: "charge",
  completed: "charge",
  assigned: "info",
  collected: "info",
  installed: "info",
  charging: "warning",
  pending: "warning",
  initiated: "warning",
  faulty: "danger",
  failed: "danger",
  grounded: "warning",
  maintenance: "info",
  retired: "muted",
  warehouse: "info",
  cancelled: "danger",
  blocked: "danger",
  expired: "warning",
};

export function Badge({ status }: { status: string }) {
  const { locale } = useLocale();
  const accountType = userTypeBadge(status);
  if (accountType) {
    return <span className={`badge ${accountType.tone}`}>{translateEnum(locale, accountType.labelSlug)}</span>;
  }
  const slug = status.toLowerCase();
  const tone = toneByStatus[slug] ?? "";
  const label = translateEnum(locale, slug);
  return <span className={`badge ${tone}`}>{label}</span>;
}