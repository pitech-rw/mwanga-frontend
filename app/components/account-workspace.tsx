"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiResourcePanel } from "./panel/api-resource-panel";
import { AgentTopUpPanel } from "./panel/agent-top-up-panel";
import { AgentTransactionsPanel } from "./panel/agent-transactions-panel";
import { AgentCommissionsPanel } from "./panel/agent-commissions-panel";
import { AgentSidebarNav } from "./nav/agent-sidebar-nav";
import { OwnerSidebarNav } from "./nav/owner-sidebar-nav";
import { AccountMenu } from "./account-menu";
import { SidebarNav } from "./nav/sidebar-nav";
import { IconBell, IconChevronLeft, IconChevronRight } from "./icons/icon-set";
import { RecordDetailModal } from "./modal/record-detail-modal";
import { LocaleSwitch } from "./misc/locale-switch";
import { useLocale, useT } from "./misc/locale";
import { localizedMenuItem } from "../../lib/nav-i18n";
import { useTheme } from "./misc/theme";
import { useToast } from "./misc/toast";
import { getApiUrl } from "../../lib/api";
import { authFetch, DATA_CHANGED_EVENT, clearSession, getAccessToken, getStoredUser, type AuthUser } from "../../lib/auth";
import { ProfilePanel } from "./panel/profile-panel";
import { ErasureRequestsPanel } from "./panel/erasure-requests-panel";
import { RevenuePanel } from "./panel/revenue-panel";
import { CommissionsPanel } from "./panel/commissions-panel";
import { TransactionLookupPanel } from "./panel/transaction-lookup-panel";
import { SwappersPanel } from "./panel/swappers-panel";
import { SalesPanel } from "./panel/sales-panel";
import {
  AGENT_API_MENU_ITEMS,
  API_MENU_ITEMS,
  OWNER_API_MENU_ITEMS,
  getMenuItem,
  type Section,
} from "../../lib/nav";
import { isResourceSection } from "../../lib/resource-create-config";
import {
  canManageOtherUsers,
  filterMenuItems,
  firstAccessibleSection,
  userCanAccessCompanyAccountTransactions,
  userCanAccessSection,
  userCanAccessStationDetail,
  userCanAccessWarehouseDetail,
} from "../../lib/nav-permissions";
import {
  companyAccountTransactionsSubRoute,
  profileHref,
  profilePathInvalid,
  profileSubRoute,
  sectionFromPathname,
  sectionHref,
  stationDetailSubRoute,
  warehouseDetailSubRoute,
} from "../../lib/nav-path";
import { periodRange } from "../../lib/periods";
import {
  formatSwapRevenueMoney,
  parseSwapRevenueTotals,
  swapRevenuePath,
} from "../../lib/swap-revenue";
import { CompanyAccountTransactionsPanel } from "./panel/company-account-transactions-panel";
import { StationDetailPanel } from "./panel/station-detail-panel";
import { WarehouseDetailPanel } from "./panel/warehouse-detail-panel";
import type { ResourceDetailPayload } from "../../lib/resource-detail";

type HealthResponse = {
  ok: boolean;
  database: string;
  userCount: number;
  timestamp: string;
};

const apiUrl = getApiUrl();

type AccountWorkspaceProps = {
  /** e.g. `/account` — used for links and breadcrumbs */
  pathPrefix: string;
};

function SidebarBrandLink({ pathPrefix }: { pathPrefix: string }) {
  const t = useT();
  const overviewHref = sectionHref(pathPrefix, "overview");

  return (
    <Link className="brand brand--logo" href={overviewHref} aria-label={t("workspace.breadcrumbOverview")}>
      <span className="sidebar-logo-shell">
        <Image
          src="/assets/logo.png"
          alt=""
          fill
          className="sidebar-logo"
          sizes="(max-width: 768px) 240px, 280px"
          priority
        />
      </span>
    </Link>
  );
}

export function AccountWorkspace({ pathPrefix }: AccountWorkspaceProps) {
  const t = useT();
  const { locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  /** Must match SSR (null / false) so avatar and layout hydrate; sync from storage after mount. */
  const [sessionUser, setSessionUser] = useState<AuthUser | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [counts, setCounts] = useState<Partial<Record<Section, number>>>({});
  const [detail, setDetail] = useState<ResourceDetailPayload | null>(null);
  const [resourceReloadKey, setResourceReloadKey] = useState(0);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [overviewMonthNetRevenue, setOverviewMonthNetRevenue] = useState<number | null>(null);
  const section = sectionFromPathname(pathname, pathPrefix);
  const companyAccountTx = companyAccountTransactionsSubRoute(pathname, pathPrefix);
  const stationDetail = stationDetailSubRoute(pathname, pathPrefix);
  const warehouseDetail = warehouseDetailSubRoute(pathname, pathPrefix);
  const profileRoute = profileSubRoute(pathname, pathPrefix);
  const onProfilePage = profileRoute !== null;
  const sessionPermissions = sessionUser?.permissions ?? [];
  const portalUserType =
    sessionUser?.type === "owner" ? "owner" : sessionUser?.type === "agent" ? "agent" : null;

  useEffect(() => {
    queueMicrotask(() => {
      setSessionUser(getStoredUser());
      setSessionReady(true);
    });
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem("mwanga-sidebar-collapsed");
        if (stored === "true") {
          setSidebarCollapsed(true);
          return;
        }
        if (stored !== "false" && window.matchMedia("(max-width: 980px)").matches) {
          setSidebarCollapsed(true);
        }
      } catch {
        /* ignore */
      }
    });
  }, []);

  useEffect(() => {
    const item = localizedMenuItem(section, t);
    if (onProfilePage) {
      document.title = t("meta.titleSignedIn", { section: t("workspace.breadcrumbProfile") });
      return;
    }
    if (companyAccountTx) {
      document.title = `Transactions · Company account #${companyAccountTx.accountId} — Mwanga`;
      return;
    }
    if (stationDetail) {
      document.title = `Station #${stationDetail.stationId} — Mwanga`;
      return;
    }
    if (warehouseDetail) {
      document.title = `Warehouse #${warehouseDetail.warehouseId} — Mwanga`;
      return;
    }
    const label = section === "overview" ? t("workspace.breadcrumbOverview") : item.title;
    document.title = t("meta.titleSignedIn", { section: label });
  }, [section, companyAccountTx, stationDetail, warehouseDetail, onProfilePage, t]);

  useEffect(() => {
    if (!getAccessToken()) {
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    try {
      localStorage.setItem("mwanga-sidebar-collapsed", String(sidebarCollapsed));
    } catch {
      /* ignore */
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!sessionReady) {
      return;
    }

    let active = true;
    const isAgentUser = sessionUser?.type === "agent";
    const isOwnerUser = sessionUser?.type === "owner";
    const permissions = sessionUser?.permissions ?? [];
    const countPortalType =
      isOwnerUser ? "owner" : isAgentUser ? "agent" : null;

    const load = async () => {
      if (!getAccessToken()) {
        return;
      }

      try {
        const [healthResponse] = await Promise.all([fetch(`${apiUrl}/health`)]);

        if (!healthResponse.ok) {
          throw new Error(t("workspace.apiNoResponse"));
        }

        if (!active) {
          return;
        }

        setHealth((await healthResponse.json()) as HealthResponse);

        if (userCanAccessSection("revenue", permissions, countPortalType)) {
          const revenueResponse = await authFetch(swapRevenuePath(periodRange("month")));
          if (revenueResponse.ok) {
            const totals = parseSwapRevenueTotals(await revenueResponse.json());
            if (active) {
              setOverviewMonthNetRevenue(totals.netRevenue);
            }
          } else if (active) {
            setOverviewMonthNetRevenue(null);
          }
        } else if (active) {
          setOverviewMonthNetRevenue(null);
        }

        setApiError(null);
      } catch (error) {
        if (!active) {
          return;
        }

        const message = error instanceof Error ? error.message : t("workspace.apiUnreachable");
        setApiError(message);
        notify({ title: t("toast.apiOffline"), message, tone: "warning" });
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [notify, sessionReady, sessionUser?.permissions, sessionUser?.type, t]);

  // Nav badges: reload after any write, when the tab is shown again, and periodically for other users' changes.
  useEffect(() => {
    if (!sessionReady) {
      return;
    }

    const userType = sessionUser?.type;
    const portalType = userType === "owner" ? "owner" : userType === "agent" ? "agent" : null;
    const baseItems =
      userType === "agent" ? AGENT_API_MENU_ITEMS : userType === "owner" ? OWNER_API_MENU_ITEMS : API_MENU_ITEMS;
    const items = filterMenuItems(baseItems, sessionUser?.permissions ?? [], portalType);

    let active = true;
    let latestRun = 0;
    let debounce: number | undefined;

    const refresh = async () => {
      if (!getAccessToken()) {
        return;
      }
      const run = ++latestRun;
      const results = await Promise.all(
        items.map(async (item) => {
          try {
            const response = await authFetch(item.apiPath);
            if (!response.ok) {
              return null;
            }
            const data = (await response.json()) as unknown;
            if (!Array.isArray(data)) {
              return null;
            }
            // Same rule as the riders table, which hides owner-riders.
            const rows =
              item.id === "riders"
                ? data.filter((row) => (row as { directoryKind?: string }).directoryKind !== "owner")
                : data;
            return [item.id, rows.length] as const;
          } catch {
            return null;
          }
        }),
      );
      if (active && run === latestRun) {
        // A failed request keeps the previous number.
        setCounts((current) => ({ ...current, ...Object.fromEntries(results.filter((entry) => entry !== null)) }));
      }
    };

    const schedule = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => void refresh(), 300);
    };
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        schedule();
      }
    };

    void refresh();
    const interval = window.setInterval(refreshIfVisible, 30_000);
    window.addEventListener(DATA_CHANGED_EVENT, schedule);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      active = false;
      window.clearTimeout(debounce);
      window.clearInterval(interval);
      window.removeEventListener(DATA_CHANGED_EVENT, schedule);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [sessionReady, sessionUser?.permissions, sessionUser?.type]);

  const signOut = () => {
    clearSession();
    router.replace("/");
  };

  const openProfile = useCallback(() => {
    router.push(profileHref(pathPrefix));
  }, [pathPrefix, router]);

  const refreshSessionUser = useCallback(() => {
    setSessionUser(getStoredUser());
  }, []);

  const onProfileSaved = useCallback(() => {
    refreshSessionUser();
    notify({ title: t("toast.profileUpdated"), message: t("toast.profileUpdatedMessage"), tone: "success" });
  }, [notify, refreshSessionUser, t]);

  const onProfileError = useCallback(
    (message: string) => {
      notify({ title: t("toast.profileError"), message, tone: "error" });
    },
    [notify, t],
  );

  // Stable: panels list it as an effect dependency, so a new function on every render (the nav
  // counts refresh every 30s) would make them refetch and flash their loading state.
  const handleForbidden = useCallback(() => {
    clearSession();
    router.replace("/");
  }, [router]);

  const bumpResourceReload = useCallback(() => {
    setResourceReloadKey((k) => k + 1);
  }, []);

  const activeMenu = localizedMenuItem(section, t);
  const accountHome = pathPrefix.endsWith("/") ? pathPrefix.slice(0, -1) : pathPrefix;
  const pageTitle = onProfilePage
    ? t("workspace.breadcrumbProfile")
    : companyAccountTx
      ? t("workspace.breadcrumbTransactions")
      : stationDetail
        ? t("workspace.breadcrumbStationDetail")
        : warehouseDetail
          ? t("workspace.breadcrumbWarehouseDetail")
          : section === "overview"
          ? t("workspace.breadcrumbOverview")
          : activeMenu.title;
  const breadcrumbLeaf = pageTitle;
  const isAgent = sessionReady && sessionUser?.type === "agent";
  const isOwner = sessionReady && sessionUser?.type === "owner";
  type AgentSection = "topUp" | "agentTransactions" | "myCommissions" | "riders" | "owners";
  const agentSection: AgentSection =
    section === "owners"
      ? "owners"
      : section === "riders"
        ? "riders"
        : section === "agentTransactions"
          ? "agentTransactions"
          : section === "myCommissions"
            ? "myCommissions"
            : "topUp";

  useEffect(() => {
    if (!sessionReady) {
      return;
    }

    if (profilePathInvalid(pathname, pathPrefix)) {
      router.replace(profileHref(pathPrefix));
      return;
    }

    const permissions = sessionUser?.permissions ?? [];
    const agent = sessionUser?.type === "agent";
    const owner = sessionUser?.type === "owner";

    if (onProfilePage) {
      return;
    }

    if (agent) {
      const blocked =
        !userCanAccessSection(section, permissions, "agent") ||
        (companyAccountTx !== null && !userCanAccessCompanyAccountTransactions(permissions)) ||
        (stationDetail !== null && !userCanAccessStationDetail(permissions)) ||
        (warehouseDetail !== null && !userCanAccessWarehouseDetail(permissions));
      if (blocked) {
        router.replace(sectionHref(pathPrefix, firstAccessibleSection(permissions, { agent: true })));
      }
      return;
    }

    if (owner) {
      const blocked =
        !userCanAccessSection(section, permissions, "owner") ||
        companyAccountTx !== null ||
        stationDetail !== null ||
        warehouseDetail !== null;
      if (blocked) {
        router.replace(sectionHref(pathPrefix, firstAccessibleSection(permissions, { owner: true })));
      }
      return;
    }

    const blockedSection = !userCanAccessSection(section, permissions);
    const blockedSubRoute =
      (companyAccountTx !== null && !userCanAccessCompanyAccountTransactions(permissions)) ||
      (stationDetail !== null && !userCanAccessStationDetail(permissions)) ||
      (warehouseDetail !== null && !userCanAccessWarehouseDetail(permissions));
    if (blockedSection || blockedSubRoute) {
      router.replace(sectionHref(pathPrefix, firstAccessibleSection(permissions)));
    }
  }, [
    sessionReady,
    sessionUser?.permissions,
    sessionUser?.type,
    section,
    companyAccountTx,
    stationDetail,
    warehouseDetail,
    router,
    pathPrefix,
    pathname,
    onProfilePage,
  ]);

  if (!sessionReady) {
    return <div className="app-shell" />;
  }

  if (isAgent) {
    const agentMenu = getMenuItem(agentSection);
    const agentTitle = agentMenu.title;
    const agentBreadcrumb = agentMenu.label;

    return (
      <div className="app-shell" data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}>
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label={t("aria.collapseSidebar")}
          onClick={() => setSidebarCollapsed(true)}
        />
        <aside className="sidebar sidebar--agent">
          <div className="sidebar-head">
            <SidebarBrandLink pathPrefix={pathPrefix} />
            <button
              type="button"
              className="sidebar-toggle"
              onClick={() => setSidebarCollapsed((value) => !value)}
              aria-label={sidebarCollapsed ? t("aria.expandSidebar") : t("aria.collapseSidebar")}
              aria-expanded={!sidebarCollapsed}
            >
              {sidebarCollapsed ? <IconChevronRight size={18} /> : <IconChevronLeft size={18} />}
            </button>
          </div>
          <AgentSidebarNav section={agentSection} pathPrefix={pathPrefix} permissions={sessionPermissions} />
          <div className="sidebar-foot">
            <span className="sidebar-foot-full">{health ? t("workspace.apiOnline") : t("workspace.apiWaiting")}</span>
            <span className="sidebar-foot-compact" title={health ? t("workspace.apiOnline") : t("toast.apiOffline")} aria-hidden="true">
              <span className={`status-dot ${health ? "online" : ""}`} />
            </span>
          </div>
        </aside>
        <main className="workspace">
          <header className="topbar">
            <div className="topbar-title">
              <div className="topbar-heading">
                <nav className="topbar-breadcrumb" aria-label="Breadcrumb">
                  <ol>
                    <li>
                      <Link href={sectionHref(pathPrefix, "topUp")}>Agent</Link>
                    </li>
                    <li className="topbar-breadcrumb-sep" aria-hidden="true">
                      /
                    </li>
                    {onProfilePage ? (
                      <>
                        <li>
                          <Link href={sectionHref(pathPrefix, agentSection)}>{agentBreadcrumb}</Link>
                        </li>
                        <li className="topbar-breadcrumb-sep" aria-hidden="true">
                          /
                        </li>
                        <li className="topbar-breadcrumb-current">{t("workspace.breadcrumbProfile")}</li>
                      </>
                    ) : (
                      <li className="topbar-breadcrumb-current">{agentBreadcrumb}</li>
                    )}
                  </ol>
                </nav>
                <h1>{onProfilePage ? pageTitle : agentTitle}</h1>
              </div>
            </div>
            <div className="topbar-actions">
              <LocaleSwitch />
              <AccountMenu
                user={sessionUser}
                theme={theme}
                onToggleTheme={toggleTheme}
                onSignOut={signOut}
                onOpenProfile={openProfile}
              />
            </div>
          </header>

          {apiError ? (
            <div className="banner" role="status">
              <div>
                <strong>Live data is unavailable.</strong>
                <p>{apiError}</p>
              </div>
            </div>
          ) : null}

          {onProfilePage && profileRoute ? (
            <ProfilePanel
              tab={profileRoute.tab}
              pathPrefix={pathPrefix}
              onSaved={onProfileSaved}
              onSessionRefresh={refreshSessionUser}
              onError={onProfileError}
              onAccountErased={handleForbidden}
            />
          ) : agentSection === "topUp" ? (
            <AgentTopUpPanel
              commissionsHref={
                userCanAccessSection("myCommissions", sessionPermissions, "agent")
                  ? sectionHref(pathPrefix, "myCommissions")
                  : undefined
              }
            />
          ) : agentSection === "agentTransactions" ? (
            <AgentTransactionsPanel reloadKey={resourceReloadKey} onForbidden={handleForbidden} />
          ) : agentSection === "myCommissions" ? (
            <AgentCommissionsPanel reloadKey={resourceReloadKey} onForbidden={handleForbidden} />
          ) : agentMenu.apiPath ? (
            <ApiResourcePanel
              section={agentSection}
              apiPath={agentMenu.apiPath}
              title={agentMenu.title}
              reloadKey={resourceReloadKey}
              onForbidden={handleForbidden}
              onDetail={setDetail}
              onRecordsChange={(count) => setCounts((current) => ({ ...current, [agentSection]: count }))}
              onCreateError={(message) => notify({ title: t("toast.createFailed"), message, tone: "error" })}
              onWalletTopUpSuccess={() => {
                bumpResourceReload();
                notify({ title: t("toast.walletUpdated"), message: t("toast.walletFloatMessage"), tone: "success" });
              }}
              onWalletTopUpError={(message) => notify({ title: t("toast.topUpFailed"), message, tone: "error" })}
              onResourceEditError={(message) => notify({ title: t("toast.updateFailed"), message, tone: "error" })}
              onResourceDeleteError={(message) => notify({ title: t("toast.deleteFailed"), message, tone: "error" })}
            />
          ) : null}
        </main>

        <RecordDetailModal
          open={detail !== null}
          payload={detail}
          permissions={sessionUser?.permissions ?? []}
          onClose={() => setDetail(null)}
        />
      </div>
    );
  }

  return (
    <div className="app-shell" data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}>
      <button
        type="button"
        className="sidebar-backdrop"
        aria-label={t("aria.collapseSidebar")}
        onClick={() => setSidebarCollapsed(true)}
      />
      <aside className="sidebar">
        <div className="sidebar-head">
          <SidebarBrandLink pathPrefix={pathPrefix} />
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? t("aria.expandSidebar") : t("aria.collapseSidebar")}
            aria-expanded={!sidebarCollapsed}
          >
            {sidebarCollapsed ? <IconChevronRight size={18} /> : <IconChevronLeft size={18} />}
          </button>
        </div>
        {isOwner ? (
          <OwnerSidebarNav
            section={section}
            counts={counts}
            collapsed={sidebarCollapsed}
            pathPrefix={pathPrefix}
            permissions={sessionPermissions}
          />
        ) : (
          <SidebarNav
            section={companyAccountTx || stationDetail ? "stations" : section}
            counts={counts}
            collapsed={sidebarCollapsed}
            pathPrefix={pathPrefix}
            permissions={sessionPermissions}
          />
        )}
        <div className="sidebar-foot">
          <span className="sidebar-foot-full">
            {health ? t("workspace.apiOnlineUsers", { count: health.userCount }) : t("workspace.apiWaitingOps")}
          </span>
          <span className="sidebar-foot-compact" title={health ? "API online" : "API offline"} aria-hidden="true">
            <span className={`status-dot ${health ? "online" : ""}`} />
          </span>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <div className="topbar-heading">
              <nav className="topbar-breadcrumb" aria-label="Breadcrumb">
                <ol>
                  <li>
                    <Link href={accountHome}>Account</Link>
                  </li>
                  <li className="topbar-breadcrumb-sep" aria-hidden="true">
                    /
                  </li>
                  {companyAccountTx ? (
                    <>
                      <li>
                        <Link href={sectionHref(pathPrefix, "companyAccounts")}>Company accounts</Link>
                      </li>
                      <li className="topbar-breadcrumb-sep" aria-hidden="true">
                        /
                      </li>
                      <li className="topbar-breadcrumb-current">Transactions</li>
                    </>
                  ) : stationDetail ? (
                    <>
                      <li>
                        <Link href={sectionHref(pathPrefix, "stations")}>Stations</Link>
                      </li>
                      <li className="topbar-breadcrumb-sep" aria-hidden="true">
                        /
                      </li>
                      <li className="topbar-breadcrumb-current">Station detail</li>
                    </>
                  ) : warehouseDetail ? (
                    <>
                      <li>
                        <Link href={sectionHref(pathPrefix, "warehouses")}>{localizedMenuItem("warehouses", t).label}</Link>
                      </li>
                      <li className="topbar-breadcrumb-sep" aria-hidden="true">
                        /
                      </li>
                      <li className="topbar-breadcrumb-current">{t("workspace.breadcrumbWarehouseDetail")}</li>
                    </>
                  ) : onProfilePage ? (
                    <>
                      <li>
                        <Link href={accountHome}>{t("workspace.breadcrumbOverview")}</Link>
                      </li>
                      <li className="topbar-breadcrumb-sep" aria-hidden="true">
                        /
                      </li>
                      <li className="topbar-breadcrumb-current">{t("workspace.breadcrumbProfile")}</li>
                    </>
                  ) : (
                    <li className="topbar-breadcrumb-current">{breadcrumbLeaf}</li>
                  )}
                </ol>
              </nav>
              <h1>{pageTitle}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <LocaleSwitch />
            <div className="notice-panel">
              <button type="button" className="icon-button" onClick={() => setNoticesOpen((open) => !open)} aria-label={t("aria.openNotifications")}>
                <IconBell size={18} />
                <span className="dot" />
              </button>
              {noticesOpen ? (
                <div className="notice-pop card">
                  <p className="notice-empty">No notifications</p>
                </div>
              ) : null}
            </div>
            <AccountMenu
              user={sessionUser}
              theme={theme}
              onToggleTheme={toggleTheme}
              onSignOut={signOut}
              onOpenProfile={openProfile}
              onManageUsers={
                canManageOtherUsers(sessionPermissions)
                  ? () => router.push(sectionHref(pathPrefix, "users"))
                  : undefined
              }
            />
          </div>
        </header>

        {apiError ? (
          <div className="banner" role="status">
            <div>
              <strong>Live data is unavailable.</strong>
              <p>{apiError}</p>
            </div>
            <button type="button" className="btn" onClick={() => notify({ title: t("toast.stillOffline"), message: apiError, tone: "warning" })}>
              Notify
            </button>
          </div>
        ) : null}

        {onProfilePage && profileRoute ? (
          <ProfilePanel
            tab={profileRoute.tab}
            pathPrefix={pathPrefix}
            onSaved={onProfileSaved}
            onSessionRefresh={refreshSessionUser}
            onError={onProfileError}
            onAccountErased={handleForbidden}
          />
        ) : null}

        {!onProfilePage && section === "overview" ? (
          <section className="stats">
            {userCanAccessSection("batteries", sessionPermissions, portalUserType) ? (
              <article className="card stat">
                <span>Batteries</span>
                <strong>{counts.batteries != null ? counts.batteries.toLocaleString() : "—"}</strong>
              </article>
            ) : null}
            {userCanAccessSection("bikes", sessionPermissions, portalUserType) ? (
              <article className="card stat">
                <span>Bikes</span>
                <strong>{counts.bikes != null ? counts.bikes.toLocaleString() : "—"}</strong>
              </article>
            ) : null}
            {userCanAccessSection("riders", sessionPermissions, portalUserType) ? (
              <article className="card stat">
                <span>{localizedMenuItem("riders", t).label}</span>
                <strong>{counts.riders != null ? counts.riders.toLocaleString() : "—"}</strong>
              </article>
            ) : null}
            {userCanAccessSection("wallets", sessionPermissions, portalUserType) ? (
              <article className="card stat">
                <span>{localizedMenuItem("wallets", t).label}</span>
                <strong>{counts.wallets != null ? counts.wallets.toLocaleString() : "—"}</strong>
              </article>
            ) : null}
            {userCanAccessSection("swaps", sessionPermissions, portalUserType) ? (
              <article className="card stat">
                <span>Swaps</span>
                <strong>{counts.swaps != null ? counts.swaps.toLocaleString() : "—"}</strong>
              </article>
            ) : null}
            {userCanAccessSection("stations", sessionPermissions, portalUserType) ? (
              <article className="card stat">
                <span>Stations</span>
                <strong>{counts.stations != null ? counts.stations.toLocaleString() : "—"}</strong>
              </article>
            ) : null}
            {userCanAccessSection("revenue", sessionPermissions, portalUserType) ? (
              <Link
                className="card stat stat-link"
                href={sectionHref(pathPrefix, "revenue")}
                aria-label={localizedMenuItem("revenue", t).title}
              >
                <span>{t("revenue.netFees")}</span>
                <strong>
                  {overviewMonthNetRevenue != null
                    ? formatSwapRevenueMoney(overviewMonthNetRevenue, locale)
                    : "—"}
                </strong>
                <em>{t("revenue.overviewPeriod")}</em>
              </Link>
            ) : null}
          </section>
        ) : null}

        {!onProfilePage && companyAccountTx ? (
          <CompanyAccountTransactionsPanel
            accountId={companyAccountTx.accountId}
            pathPrefix={pathPrefix}
            onForbidden={handleForbidden}
          />
        ) : null}

        {!onProfilePage && stationDetail ? (
          <StationDetailPanel
            stationId={stationDetail.stationId}
            pathPrefix={pathPrefix}
            permissions={sessionPermissions}
            onForbidden={handleForbidden}
          />
        ) : null}

        {!onProfilePage && warehouseDetail ? (
          <WarehouseDetailPanel
            warehouseId={warehouseDetail.warehouseId}
            pathPrefix={pathPrefix}
            permissions={sessionPermissions}
            onForbidden={handleForbidden}
          />
        ) : null}

        {!onProfilePage && section === "erasureRequests" ? (
          <ErasureRequestsPanel onForbidden={handleForbidden} />
        ) : null}

        {!onProfilePage && section === "revenue" ? (
          <RevenuePanel onForbidden={handleForbidden} />
        ) : null}

        {!onProfilePage && section === "commissions" ? (
          <CommissionsPanel onForbidden={handleForbidden} />
        ) : null}

        {!onProfilePage && section === "transactionLookup" ? (
          <TransactionLookupPanel permissions={sessionPermissions} onForbidden={handleForbidden} />
        ) : null}

        {!onProfilePage && section === "sales" ? (
          <SalesPanel
            permissions={sessionPermissions}
            onForbidden={handleForbidden}
            onSuccess={(message) => notify({ title: message, message: "", tone: "success" })}
            onError={(message) => notify({ title: t("sales.toast.failed"), message, tone: "error" })}
          />
        ) : null}

        {!onProfilePage && section === "swappers" ? (
          <SwappersPanel
            pathPrefix={pathPrefix}
            permissions={sessionPermissions}
            onForbidden={handleForbidden}
            onAssignSuccess={() =>
              notify({ title: t("toast.assignmentSaved"), message: t("toast.assignmentSavedMessage"), tone: "success" })
            }
            onAssignError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
          />
        ) : null}

        {!onProfilePage &&
        activeMenu.apiPath &&
        isResourceSection(section) &&
        !companyAccountTx &&
        !stationDetail &&
        !warehouseDetail ? (
          <ApiResourcePanel
            section={section}
            apiPath={activeMenu.apiPath}
            title={activeMenu.title}
            pathPrefix={pathPrefix}
            reloadKey={resourceReloadKey}
            onForbidden={handleForbidden}
            onDetail={setDetail}
            onRecordsChange={(count) => setCounts((current) => ({ ...current, [section]: count }))}
            onCreateError={(message) => notify({ title: t("toast.createFailed"), message, tone: "error" })}
            onCreateSuccess={() => notify({ title: t("toast.created"), message: t("toast.createdMessage", { title: activeMenu.title }), tone: "success" })}
            onAssignSuccess={() =>
              notify({ title: t("toast.assignmentSaved"), message: t("toast.assignmentSavedMessage"), tone: "success" })
            }
            onAssignError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
            onBatteryStationSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.stationUpdated"), message: t("toast.stationUpdatedMessage"), tone: "success" });
            }}
            onBatteryStationError={(message) => notify({ title: t("toast.attachFailed"), message, tone: "error" })}
            onBatteryBikeSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.bikeUpdated"), message: t("toast.bikeBatteryMessage"), tone: "success" });
            }}
            onBatteryBikeError={(message) => notify({ title: t("toast.attachFailed"), message, tone: "error" })}
            onBikeRiderSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.bikeUpdated"), message: t("toast.bikeRiderMessage"), tone: "success" });
            }}
            onBikeRiderError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
            onCardRiderSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.cardUpdated"), message: t("toast.cardRiderMessage"), tone: "success" });
            }}
            onCardRiderError={(message) => notify({ title: t("toast.assignmentFailed"), message, tone: "error" })}
            onWalletTopUpSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.walletUpdated"), message: t("toast.walletTopUpMessage"), tone: "success" });
            }}
            onWalletTopUpError={(message) => notify({ title: t("toast.topUpFailed"), message, tone: "error" })}
            onWalletDeleteSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.walletDeleted"), message: t("toast.walletDeletedMessage"), tone: "success" });
            }}
            onWalletDeleteError={(message) => notify({ title: t("toast.deleteFailed"), message, tone: "error" })}
            onResourceEditSuccess={() => {
              bumpResourceReload();
              notify({ title: t("toast.recordUpdated"), message: t("toast.recordUpdatedMessage"), tone: "success" });
            }}
            onResourceEditError={(message) => notify({ title: t("toast.updateFailed"), message, tone: "error" })}
            onResourceDeleteSuccess={() => {
              bumpResourceReload();
              if (section === "users") {
                notify({
                  title: "User deactivated",
                  message: "Sign-in disabled. The account stays in the list as inactive.",
                  tone: "success",
                });
              } else {
                notify({ title: t("toast.recordDeleted"), message: t("toast.recordDeletedMessage"), tone: "success" });
              }
            }}
            onResourceDeleteError={(message) => notify({ title: t("toast.deleteFailed"), message, tone: "error" })}
          />
        ) : null}
      </main>

      <RecordDetailModal
          open={detail !== null}
          payload={detail}
          permissions={sessionUser?.permissions ?? []}
          onClose={() => setDetail(null)}
        />
    </div>
  );
}
