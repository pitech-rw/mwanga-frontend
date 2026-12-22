"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { dashboardTabs, isDashboardTab, type DashboardTab } from "@/lib/dashboard";
import type { MessageKey } from "@/lib/i18n/translate";
import { PERIOD_PRESETS, type PeriodPreset } from "@/lib/periods";
import { useLocale } from "../../misc/locale";
import { PeriodPresets } from "../../misc/period-presets";
import { FinanceTab } from "./finance-tab";
import { OverviewTab } from "./overview-tab";
import { RidersTab } from "./riders-tab";
import { SalesTab } from "./sales-tab";
import { StationsTab } from "./stations-tab";

const TAB_LABELS: Record<DashboardTab, MessageKey> = {
  overview: "dashboard.tab.overview",
  riders: "dashboard.tab.riders",
  stations: "dashboard.tab.stations",
  finance: "dashboard.tab.finance",
  sales: "dashboard.tab.sales",
};

/** Month to date unless the link says otherwise: the business-review view, with a daily trend. */
const DEFAULT_PRESET: PeriodPreset = "month";

function isPreset(value: string | null): value is PeriodPreset {
  return value != null && (PERIOD_PRESETS as readonly string[]).includes(value);
}

type DashboardPanelProps = {
  pathPrefix: string;
  permissions: readonly string[];
  userType: string | null | undefined;
  onForbidden?: () => void;
};

/**
 * The staff dashboard: one tab per branch of the metric tree, all scoped by one period row. The tab and
 * period live in the URL (`?tab=riders&period=week`), so a view can be shared or reloaded.
 */
export function DashboardPanel({ pathPrefix, permissions, userType, onForbidden }: DashboardPanelProps) {
  const { t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const baseId = useId();

  const tabs = dashboardTabs(permissions, userType);
  const requestedTab = searchParams.get("tab");
  const tab = isDashboardTab(requestedTab) && tabs.includes(requestedTab) ? requestedTab : tabs[0];
  const requestedPreset = searchParams.get("period");
  const preset = isPreset(requestedPreset) ? requestedPreset : DEFAULT_PRESET;

  const href = (next: { tab?: DashboardTab; preset?: PeriodPreset }) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", next.tab ?? tab);
    params.set("period", next.preset ?? preset);
    return `${pathname}?${params.toString()}`;
  };

  if (!tab) {
    return null;
  }

  const tabId = (id: DashboardTab) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;
  const tabProps = { preset, pathPrefix, onForbidden };

  return (
    <div className="dash">
      <nav className="drawer-tabs dash-tabs" role="tablist" aria-label={t("dashboard.tabsLabel")}>
        {tabs.map((id) => {
          const selected = id === tab;
          return (
            <Link
              key={id}
              id={tabId(id)}
              href={href({ tab: id })}
              replace
              scroll={false}
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              className={selected ? "drawer-tab drawer-tab-active" : "drawer-tab"}
            >
              {t(TAB_LABELS[id])}
            </Link>
          );
        })}
      </nav>

      <div className="dash-filters">
        <PeriodPresets value={preset} onChange={(next) => router.replace(href({ preset: next }), { scroll: false })} />
        <p className="dash-caption">{t("dashboard.periodCaption")}</p>
      </div>

      <div id={panelId} role="tabpanel" aria-labelledby={tabId(tab)}>
        {tab === "overview" ? <OverviewTab {...tabProps} /> : null}
        {tab === "riders" ? <RidersTab {...tabProps} /> : null}
        {tab === "stations" ? <StationsTab {...tabProps} /> : null}
        {tab === "finance" ? <FinanceTab {...tabProps} /> : null}
        {tab === "sales" ? <SalesTab {...tabProps} /> : null}
      </div>
    </div>
  );
}
