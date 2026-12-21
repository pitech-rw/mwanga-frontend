import { browserTimeZone, rangeQuery, type PeriodRange } from "./periods";
import { PERMISSIONS } from "./permission-strings";
import { userMayUsePermission } from "./table-row-actions";

/**
 * Product dashboard (`GET /dashboard/*`): one tab per branch of the metric tree. Period figures cover
 * `[from, to)` with days counted in the viewer's time zone; `live` is the state now (null when asked
 * with `live=false`, as for the period compared with).
 */
export const DASHBOARD_TABS = ["overview", "riders", "stations", "finance", "sales"] as const;
export type DashboardTab = (typeof DASHBOARD_TABS)[number];

export function isDashboardTab(value: string | null | undefined): value is DashboardTab {
  return value != null && (DASHBOARD_TABS as readonly string[]).includes(value);
}

/** User types the server lets read every record (`isUnrestrictedRead`); the Sales tab needs one. */
const BACK_OFFICE_TYPES: readonly string[] = ["admin", "office", "office_manager", "sales_manager", "viewer"];

/** The tabs a user may open, in display order (the server enforces the same rules). */
export function dashboardTabs(permissions: readonly string[], userType: string | null | undefined): DashboardTab[] {
  const may = (permission: string) => userMayUsePermission(permissions, permission);
  const tabs: DashboardTab[] = [];
  if (may(PERMISSIONS.dashboard.read)) {
    tabs.push("overview", "riders", "stations");
  }
  if (may(PERMISSIONS.reconciliation.read)) {
    tabs.push("finance");
  }
  const backOffice = permissions.includes(PERMISSIONS.system.admin) || BACK_OFFICE_TYPES.includes(userType ?? "");
  if (may(PERMISSIONS.sales.read) && backOffice) {
    tabs.push("sales");
  }
  return tabs;
}

/** Whether money figures (revenue) show on the Overview and Stations tabs. */
export function dashboardShowsMoney(permissions: readonly string[]): boolean {
  return userMayUsePermission(permissions, PERMISSIONS.reconciliation.read);
}

export function dashboardPath(tab: DashboardTab, range: PeriodRange | null, live = true): string {
  const extra: Record<string, string> = { tz: browserTimeZone() };
  if (!live) {
    extra.live = "false";
  }
  return `/dashboard/${tab}${rangeQuery(range, extra)}`;
}

// ---------- Parsing (tolerant: a field the server does not send reads as 0, null or empty) ----------

type Rec = Record<string, unknown>;

function rec(value: unknown): Rec {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Rec) : {};
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value: unknown): number | null {
  if (value == null || value === "") {
    return null;
  }
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function str(value: unknown): string {
  return value == null ? "" : String(value);
}

function strOrNull(value: unknown): string | null {
  return value == null || value === "" ? null : String(value);
}

function list<T>(value: unknown, parse: (row: Rec) => T): T[] {
  return Array.isArray(value) ? value.map((row) => parse(rec(row))) : [];
}

/** A capped follow-up list: `count` is every match, `items` at most `listLimit` of them. */
export type Capped<T> = { count: number; items: T[] };

function capped<T>(value: unknown, key: string, parse: (row: Rec) => T): Capped<T> {
  const record = rec(value);
  return { count: num(record.count), items: list(record[key], parse) };
}

export type DashboardThresholds = {
  lowStockReadyPacks: number;
  staleChargingHours: number;
  staleOpenSwapMinutes: number;
  lapsedQuietDays: number;
  lapsedLookbackDays: number;
  activeRiderDays: number;
  idleBikeDays: number;
  cardExpiryDays: number;
  replacementSoh: number;
  agentFloatLookbackDays: number;
  expectedCollectionDays: number;
  listLimit: number;
};

/** Mirrors `server/src/dashboard/dashboard-thresholds.ts`; every response echoes the values it used. */
const DEFAULT_THRESHOLDS: DashboardThresholds = {
  lowStockReadyPacks: 2,
  staleChargingHours: 4,
  staleOpenSwapMinutes: 30,
  lapsedQuietDays: 7,
  lapsedLookbackDays: 30,
  activeRiderDays: 30,
  idleBikeDays: 7,
  cardExpiryDays: 30,
  replacementSoh: 75,
  agentFloatLookbackDays: 7,
  expectedCollectionDays: 7,
  listLimit: 50,
};

function thresholds(value: unknown): DashboardThresholds {
  const record = rec(value);
  const result = { ...DEFAULT_THRESHOLDS };
  for (const key of Object.keys(result) as (keyof DashboardThresholds)[]) {
    const n = numOrNull(record[key]);
    if (n != null) {
      result[key] = n;
    }
  }
  return result;
}

type ReportBase = {
  /** When the server computed the report (ISO). */
  generatedAt: string;
  /** Days the period covers, up to now for a period still running (at least 1). */
  days: number;
  currency: string;
  thresholds: DashboardThresholds;
};

function base(record: Rec): ReportBase {
  return {
    generatedAt: str(record.generatedAt),
    days: Math.max(1, num(record.days)),
    currency: str(record.currency) || "USD",
    thresholds: thresholds(record.thresholds),
  };
}

// ---------- Overview ----------

export type OverviewReport = ReportBase & {
  swaps: {
    completed: number;
    refunded: number;
    failed: number;
    cancelled: number;
    completionRate: number | null;
    perDay: number;
    activeRiders: number;
    perActiveRiderPerDay: number | null;
    avgSocDelivered: number | null;
    avgKwhDelivered: number | null;
    kwhCoverage: number | null;
    medianMinutesToComplete: number | null;
  };
  /** Null without `reconciliation:read`. */
  revenue: { netRevenue: number; netVat: number; perSwap: number | null } | null;
  daily: { date: string; completed: number; riders: number; netRevenue: number | null }[];
  hourly: { hour: number; completed: number }[];
  live: {
    packs: {
      ready: number;
      charging: number;
      staleCharging: number;
      readiness: number | null;
      outOfService: { status: string; packs: number }[];
    };
    lowStockStations: { stationId: number; code: string; name: string; ready: number; charging: number }[];
    staleChargingStations: { stationId: number; code: string; name: string; staleCharging: number }[];
    openSwaps: {
      open: number;
      stale: number;
      staleSwaps: { swapId: number; status: string; stationId: number; stationName: string; openedAt: string; minutesOpen: number }[];
    };
    openIncidents: { open: number; oldestAt: string | null };
  } | null;
};

export function parseOverview(data: unknown): OverviewReport {
  const record = rec(data);
  const swaps = rec(record.swaps);
  const revenue = record.revenue == null ? null : rec(record.revenue);
  const live = record.live == null ? null : rec(record.live);
  const packs = rec(live?.packs);
  const openSwaps = rec(live?.openSwaps);
  const incidents = rec(live?.openIncidents);
  return {
    ...base(record),
    swaps: {
      completed: num(swaps.completed),
      refunded: num(swaps.refunded),
      failed: num(swaps.failed),
      cancelled: num(swaps.cancelled),
      completionRate: numOrNull(swaps.completionRate),
      perDay: num(swaps.perDay),
      activeRiders: num(swaps.activeRiders),
      perActiveRiderPerDay: numOrNull(swaps.perActiveRiderPerDay),
      avgSocDelivered: numOrNull(swaps.avgSocDelivered),
      avgKwhDelivered: numOrNull(swaps.avgKwhDelivered),
      kwhCoverage: numOrNull(swaps.kwhCoverage),
      medianMinutesToComplete: numOrNull(swaps.medianMinutesToComplete),
    },
    revenue: revenue
      ? { netRevenue: num(revenue.netRevenue), netVat: num(revenue.netVat), perSwap: numOrNull(revenue.perSwap) }
      : null,
    daily: list(record.daily, (row) => ({
      date: str(row.date),
      completed: num(row.completed),
      riders: num(row.riders),
      netRevenue: numOrNull(row.netRevenue),
    })),
    hourly: list(record.hourly, (row) => ({ hour: num(row.hour), completed: num(row.completed) })),
    live: live
      ? {
          packs: {
            ready: num(packs.ready),
            charging: num(packs.charging),
            staleCharging: num(packs.staleCharging),
            readiness: numOrNull(packs.readiness),
            outOfService: Object.entries(rec(packs.outOfService)).map(([status, count]) => ({ status, packs: num(count) })),
          },
          lowStockStations: list(live.lowStockStations, (row) => ({
            stationId: num(row.stationId),
            code: str(row.code),
            name: str(row.name),
            ready: num(row.ready),
            charging: num(row.charging),
          })),
          staleChargingStations: list(live.staleChargingStations, (row) => ({
            stationId: num(row.stationId),
            code: str(row.code),
            name: str(row.name),
            staleCharging: num(row.staleCharging),
          })),
          openSwaps: {
            open: num(openSwaps.open),
            stale: num(openSwaps.stale),
            staleSwaps: list(openSwaps.staleSwaps, (row) => ({
              swapId: num(row.swapId),
              status: str(row.status),
              stationId: num(row.stationId),
              stationName: str(row.stationName),
              openedAt: str(row.openedAt),
              minutesOpen: num(row.minutesOpen),
            })),
          },
          openIncidents: { open: num(incidents.open), oldestAt: strOrNull(incidents.oldestAt) },
        }
      : null,
  };
}

// ---------- Riders ----------

export type RiderContact = { userId: number; name: string; phone: string | null; lastSwapAt: string | null };

export type RidersReport = ReportBase & {
  active: {
    inPeriod: number;
    day: number;
    week: number;
    month: number;
    stickiness: number | null;
    swapsPerRiderPerDay: number | null;
  };
  acquisition: {
    registered: number;
    registeredActivated: number;
    activationRate: number | null;
    firstSwaps: number;
    medianDaysToFirstSwap: number | null;
  };
  frequency: { bucket: string; riders: number }[];
  segments: { segment: string; riders: number; swaps: number }[];
  topUps: { count: number; walletCredit: number; average: number | null; customers: number; perActiveRider: number | null };
  live: {
    lapsed: Capped<RiderContact & { swaps: number }>;
    wallets: {
      prepaid: number;
      riderWallets: number;
      fleetWallets: number;
      /** Null when the swap fee is not configured. */
      minimumBalance: number | null;
      belowMinimum: Capped<RiderContact & { balance: number | null }> | null;
    };
    bikes: {
      active: number;
      reserved: number;
      available: number;
      inStock: number;
      idle: Capped<{
        bikeId: number;
        plateNumber: string | null;
        model: string;
        riderUserId: number;
        riderName: string;
        phone: string | null;
        lastSwapAt: string | null;
      }>;
    };
    cards: {
      ridersWithoutUsableCard: Capped<{ userId: number; name: string; phone: string | null; bikeId: number; plateNumber: string | null }>;
      expiringSoon: number;
    };
  } | null;
};

function riderContact(row: Rec): RiderContact {
  return { userId: num(row.userId), name: str(row.name), phone: strOrNull(row.phone), lastSwapAt: strOrNull(row.lastSwapAt) };
}

export function parseRiders(data: unknown): RidersReport {
  const record = rec(data);
  const active = rec(record.active);
  const acquisition = rec(record.acquisition);
  const topUps = rec(record.topUps);
  const live = record.live == null ? null : rec(record.live);
  const wallets = rec(live?.wallets);
  const bikes = rec(live?.bikes);
  const cards = rec(live?.cards);
  return {
    ...base(record),
    active: {
      inPeriod: num(active.inPeriod),
      day: num(active.day),
      week: num(active.week),
      month: num(active.month),
      stickiness: numOrNull(active.stickiness),
      swapsPerRiderPerDay: numOrNull(active.swapsPerRiderPerDay),
    },
    acquisition: {
      registered: num(acquisition.registered),
      registeredActivated: num(acquisition.registeredActivated),
      activationRate: numOrNull(acquisition.activationRate),
      firstSwaps: num(acquisition.firstSwaps),
      medianDaysToFirstSwap: numOrNull(acquisition.medianDaysToFirstSwap),
    },
    frequency: list(record.frequency, (row) => ({ bucket: str(row.bucket), riders: num(row.riders) })),
    segments: list(record.segments, (row) => ({ segment: str(row.segment), riders: num(row.riders), swaps: num(row.swaps) })),
    topUps: {
      count: num(topUps.count),
      walletCredit: num(topUps.walletCredit),
      average: numOrNull(topUps.average),
      customers: num(topUps.customers),
      perActiveRider: numOrNull(topUps.perActiveRider),
    },
    live: live
      ? {
          lapsed: capped(live.lapsed, "riders", (row) => ({ ...riderContact(row), swaps: num(row.swaps) })),
          wallets: {
            prepaid: num(wallets.prepaid),
            riderWallets: num(wallets.riderWallets),
            fleetWallets: num(wallets.fleetWallets),
            minimumBalance: numOrNull(wallets.minimumBalance),
            belowMinimum:
              wallets.belowMinimum == null
                ? null
                : capped(wallets.belowMinimum, "riders", (row) => ({ ...riderContact(row), balance: numOrNull(row.balance) })),
          },
          bikes: {
            active: num(bikes.active),
            reserved: num(bikes.reserved),
            available: num(bikes.available),
            inStock: num(bikes.inStock),
            idle: capped(bikes.idle, "bikes", (row) => ({
              bikeId: num(row.bikeId),
              plateNumber: strOrNull(row.plateNumber),
              model: str(row.model),
              riderUserId: num(row.riderUserId),
              riderName: str(row.riderName),
              phone: strOrNull(row.phone),
              lastSwapAt: strOrNull(row.lastSwapAt),
            })),
          },
          cards: {
            ridersWithoutUsableCard: capped(cards.ridersWithoutUsableCard, "riders", (row) => ({
              userId: num(row.userId),
              name: str(row.name),
              phone: strOrNull(row.phone),
              bikeId: num(row.bikeId),
              plateNumber: strOrNull(row.plateNumber),
            })),
            expiringSoon: num(cards.expiringSoon),
          },
        }
      : null,
  };
}

// ---------- Stations & batteries ----------

export type StationRow = {
  stationId: number;
  code: string;
  name: string;
  status: string;
  chargingCapacity: number | null;
  completed: number;
  refunds: number;
  failed: number;
  cancelled: number;
  swappers: number;
  p50Minutes: number | null;
  p90Minutes: number | null;
  avgIncomingSoc: number | null;
  avgOutgoingSoc: number | null;
  perDay: number;
  share: number | null;
  completionRate: number | null;
  swapsPerSwapperPerDay: number | null;
  /** Null without `reconciliation:read`. */
  netRevenue: number | null;
  /** Null when asked with `live=false`. */
  stock: { packs: number; ready: number; charging: number; staleCharging: number; outOfService: number; operators: number } | null;
};

export type Bucket = { bucket: string; packs: number };

export type StationsReport = ReportBase & {
  totals: { completed: number; stations: number; activeStations: number; perStationPerDay: number | null };
  stations: StationRow[];
  incidents: {
    reported: number;
    per1000Swaps: number | null;
    damaged: number;
    dismissed: number;
    medianHoursToDecision: number | null;
    byModel: { manufacturer: string; model: string; incidents: number; swaps: number; per1000Swaps: number | null }[];
  };
  fleet: {
    packs: number;
    byStatusAndLocation: { status: string; location: string; packs: number }[];
    inCirculation: number;
    activeBikes: number;
    packsPerActiveBike: number | null;
    soh: { average: number | null; buckets: Bucket[] };
    cycles: { p50: number | null; p90: number | null; max: number | null; buckets: Bucket[] };
    replacementWatchlist: Capped<{
      batteryId: number;
      serialNumber: string;
      manufacturer: string | null;
      model: string | null;
      soh: number | null;
      cycleCount: number | null;
      status: string;
      location: string;
      stationName: string | null;
      bikePlate: string | null;
    }>;
    turnsPerDay: number | null;
  } | null;
};

function buckets(value: unknown): Bucket[] {
  return list(value, (row) => ({ bucket: str(row.bucket), packs: num(row.packs) }));
}

export function parseStations(data: unknown): StationsReport {
  const record = rec(data);
  const totals = rec(record.totals);
  const incidents = rec(record.incidents);
  const fleet = record.fleet == null ? null : rec(record.fleet);
  const soh = rec(fleet?.soh);
  const cycles = rec(fleet?.cycles);
  return {
    ...base(record),
    totals: {
      completed: num(totals.completed),
      stations: num(totals.stations),
      activeStations: num(totals.activeStations),
      perStationPerDay: numOrNull(totals.perStationPerDay),
    },
    stations: list(record.stations, (row): StationRow => {
      const stock = row.stock == null ? null : rec(row.stock);
      return {
        stationId: num(row.stationId),
        code: str(row.code),
        name: str(row.name),
        status: str(row.status),
        chargingCapacity: numOrNull(row.chargingCapacity),
        completed: num(row.completed),
        refunds: num(row.refunds),
        failed: num(row.failed),
        cancelled: num(row.cancelled),
        swappers: num(row.swappers),
        p50Minutes: numOrNull(row.p50Minutes),
        p90Minutes: numOrNull(row.p90Minutes),
        avgIncomingSoc: numOrNull(row.avgIncomingSoc),
        avgOutgoingSoc: numOrNull(row.avgOutgoingSoc),
        perDay: num(row.perDay),
        share: numOrNull(row.share),
        completionRate: numOrNull(row.completionRate),
        swapsPerSwapperPerDay: numOrNull(row.swapsPerSwapperPerDay),
        netRevenue: numOrNull(row.netRevenue),
        stock: stock
          ? {
              packs: num(stock.packs),
              ready: num(stock.ready),
              charging: num(stock.charging),
              staleCharging: num(stock.staleCharging),
              outOfService: num(stock.outOfService),
              operators: num(stock.operators),
            }
          : null,
      };
    }),
    incidents: {
      reported: num(incidents.reported),
      per1000Swaps: numOrNull(incidents.per1000Swaps),
      damaged: num(incidents.damaged),
      dismissed: num(incidents.dismissed),
      medianHoursToDecision: numOrNull(incidents.medianHoursToDecision),
      byModel: list(incidents.byModel, (row) => ({
        manufacturer: str(row.manufacturer),
        model: str(row.model),
        incidents: num(row.incidents),
        swaps: num(row.swaps),
        per1000Swaps: numOrNull(row.per1000Swaps),
      })),
    },
    fleet: fleet
      ? {
          packs: num(fleet.packs),
          byStatusAndLocation: list(fleet.byStatusAndLocation, (row) => ({
            status: str(row.status),
            location: str(row.location),
            packs: num(row.packs),
          })),
          inCirculation: num(fleet.inCirculation),
          activeBikes: num(fleet.activeBikes),
          packsPerActiveBike: numOrNull(fleet.packsPerActiveBike),
          soh: { average: numOrNull(soh.average), buckets: buckets(soh.buckets) },
          cycles: {
            p50: numOrNull(cycles.p50),
            p90: numOrNull(cycles.p90),
            max: numOrNull(cycles.max),
            buckets: buckets(cycles.buckets),
          },
          replacementWatchlist: capped(fleet.replacementWatchlist, "packs", (row) => ({
            batteryId: num(row.batteryId),
            serialNumber: str(row.serialNumber),
            manufacturer: strOrNull(row.manufacturer),
            model: strOrNull(row.model),
            soh: numOrNull(row.soh),
            cycleCount: numOrNull(row.cycleCount),
            status: str(row.status),
            location: str(row.location),
            stationName: strOrNull(row.stationName),
            bikePlate: strOrNull(row.bikePlate),
          })),
          turnsPerDay: numOrNull(fleet.turnsPerDay),
        }
      : null,
  };
}

// ---------- Finance & agents ----------

export type MethodTotals = { method: string; received: number; refunded: number; net: number; payments: number };

export type FinanceReport = ReportBase & {
  revenue: {
    captured: number;
    vat: number;
    refunded: number;
    refundedVat: number;
    net: number;
    netVat: number;
    swapsCaptured: number;
    refunds: number;
    refundRate: number | null;
    activeRiders: number;
    perActiveRider: number | null;
    perDay: number;
  };
  daily: { date: string; netRevenue: number; refundedRevenue: number }[];
  topUps: {
    count: number;
    cashCollected: number;
    walletCredit: number;
    promo: number;
    tax: number;
    commission: number;
    commissionShareOfCash: number | null;
    customers: number;
  };
  agents: {
    total: number;
    active: number;
    withTopUps: number;
    activeRate: number | null;
    topUpsPerActiveAgentPerDay: number | null;
    top: { agentId: number; name: string; status: string; topUps: number; cashCollected: number; commission: number; floatOnHand: number }[];
    receiptMismatches: { agentId: number; name: string; receiptCash: number; ledgerCash: number }[];
  };
  bikeSales: { received: number; refunded: number; net: number; payments: number; byMethod: MethodTotals[] };
  live: {
    balances: {
      customerPrepaid: number;
      riderWallets: number;
      fleetWallets: number;
      agentFloat: number;
      companyAccounts: { id: number; name: string; currency: string; balance: number }[];
    };
    lowFloatAgents: { agentId: number; name: string; phone: string | null; floatOnHand: number; avgDailyCash: number }[];
    ledger: {
      healthy: boolean;
      unbalancedTransactions: number;
      accountsWithDrift: number;
      drift: number;
      swapFeeMismatches: number;
    };
    prepaidDaysOfCover: number | null;
  } | null;
};

function methodTotals(value: unknown): MethodTotals[] {
  return list(value, (row) => ({
    method: str(row.method),
    received: num(row.received),
    refunded: num(row.refunded),
    net: num(row.net),
    payments: num(row.payments),
  }));
}

export function parseFinance(data: unknown): FinanceReport {
  const record = rec(data);
  const revenue = rec(record.revenue);
  const topUps = rec(record.topUps);
  const agents = rec(record.agents);
  const bikeSales = rec(record.bikeSales);
  const live = record.live == null ? null : rec(record.live);
  const balances = rec(live?.balances);
  const ledger = rec(live?.ledger);
  return {
    ...base(record),
    revenue: {
      captured: num(revenue.captured),
      vat: num(revenue.vat),
      refunded: num(revenue.refunded),
      refundedVat: num(revenue.refundedVat),
      net: num(revenue.net),
      netVat: num(revenue.netVat),
      swapsCaptured: num(revenue.swapsCaptured),
      refunds: num(revenue.refunds),
      refundRate: numOrNull(revenue.refundRate),
      activeRiders: num(revenue.activeRiders),
      perActiveRider: numOrNull(revenue.perActiveRider),
      perDay: num(revenue.perDay),
    },
    daily: list(record.daily, (row) => ({
      date: str(row.date),
      netRevenue: num(row.netRevenue),
      refundedRevenue: num(row.refundedRevenue),
    })),
    topUps: {
      count: num(topUps.count),
      cashCollected: num(topUps.cashCollected),
      walletCredit: num(topUps.walletCredit),
      promo: num(topUps.promo),
      tax: num(topUps.tax),
      commission: num(topUps.commission),
      commissionShareOfCash: numOrNull(topUps.commissionShareOfCash),
      customers: num(topUps.customers),
    },
    agents: {
      total: num(agents.total),
      active: num(agents.active),
      withTopUps: num(agents.withTopUps),
      activeRate: numOrNull(agents.activeRate),
      topUpsPerActiveAgentPerDay: numOrNull(agents.topUpsPerActiveAgentPerDay),
      top: list(agents.top, (row) => ({
        agentId: num(row.agentId),
        name: str(row.name),
        status: str(row.status),
        topUps: num(row.topUps),
        cashCollected: num(row.cashCollected),
        commission: num(row.commission),
        floatOnHand: num(row.floatOnHand),
      })),
      receiptMismatches: list(agents.receiptMismatches, (row) => ({
        agentId: num(row.agentId),
        name: str(row.name),
        receiptCash: num(row.receiptCash),
        ledgerCash: num(row.ledgerCash),
      })),
    },
    bikeSales: {
      received: num(bikeSales.received),
      refunded: num(bikeSales.refunded),
      net: num(bikeSales.net),
      payments: num(bikeSales.payments),
      byMethod: methodTotals(bikeSales.byMethod),
    },
    live: live
      ? {
          balances: {
            customerPrepaid: num(balances.customerPrepaid),
            riderWallets: num(balances.riderWallets),
            fleetWallets: num(balances.fleetWallets),
            agentFloat: num(balances.agentFloat),
            companyAccounts: list(balances.companyAccounts, (row) => ({
              id: num(row.id),
              name: str(row.name),
              currency: str(row.currency),
              balance: num(row.balance),
            })),
          },
          lowFloatAgents: list(live.lowFloatAgents, (row) => ({
            agentId: num(row.agentId),
            name: str(row.name),
            phone: strOrNull(row.phone),
            floatOnHand: num(row.floatOnHand),
            avgDailyCash: num(row.avgDailyCash),
          })),
          ledger: {
            healthy: ledger.healthy === true,
            unbalancedTransactions: num(ledger.unbalancedTransactions),
            accountsWithDrift: num(ledger.accountsWithDrift),
            drift: num(ledger.drift),
            swapFeeMismatches: num(ledger.swapFeeMismatches),
          },
          prepaidDaysOfCover: numOrNull(live.prepaidDaysOfCover),
        }
      : null,
  };
}

// ---------- Sales & financing ----------

export type SalesReport = ReportBase & {
  booked: {
    count: number;
    value: number;
    listValue: number;
    discount: number;
    discountRate: number | null;
    plans: { plan: string; sales: number }[];
    frequencies: { frequency: string; sales: number }[];
  };
  handedOver: number;
  medianDaysToHandover: number | null;
  paidOff: number;
  cancelled: number;
  collections: { received: number; refunded: number; net: number; payments: number; byMethod: MethodTotals[] };
  live: {
    pipeline: {
      reserved: number;
      delivered: number;
      paidOff: number;
      reservedMedianAgeDays: number | null;
      reservedOldestAgeDays: number | null;
    };
    portfolio: {
      sales: number;
      outstanding: number;
      overdue: number;
      collectionRate: number | null;
      par: { par1: number | null; par7: number | null; par30: number | null };
      aging: { bucket: string; sales: number; balance: number; overdue: number }[];
      expectedNext: number;
    };
    notRiding: Capped<{
      saleId: number;
      saleNumber: string;
      bikeId: number;
      plateNumber: string | null;
      ownerId: number;
      ownerName: string;
      ownerPhone: string | null;
      handedOverAt: string;
      lastSwapAt: string | null;
      daysSinceSwap: number | null;
      overdueAmount: number;
      daysOverdue: number;
    }>;
    stock: { bikesInStock: number; heldBySales: number; free: number };
  } | null;
};

const PLANS = ["full", "instalment"] as const;
const FREQUENCIES = ["daily", "weekly", "monthly"] as const;

export function parseSales(data: unknown): SalesReport {
  const record = rec(data);
  const booked = rec(record.booked);
  const plans = rec(booked.plans);
  const frequencies = rec(booked.frequencies);
  const collections = rec(record.collections);
  const live = record.live == null ? null : rec(record.live);
  const pipeline = rec(live?.pipeline);
  const portfolio = rec(live?.portfolio);
  const par = rec(portfolio.par);
  const stock = rec(live?.stock);
  return {
    ...base(record),
    booked: {
      count: num(booked.count),
      value: num(booked.value),
      listValue: num(booked.listValue),
      discount: num(booked.discount),
      discountRate: numOrNull(booked.discountRate),
      plans: PLANS.map((plan) => ({ plan, sales: num(plans[plan]) })),
      frequencies: FREQUENCIES.map((frequency) => ({ frequency, sales: num(frequencies[frequency]) })),
    },
    handedOver: num(record.handedOver),
    medianDaysToHandover: numOrNull(record.medianDaysToHandover),
    paidOff: num(record.paidOff),
    cancelled: num(record.cancelled),
    collections: {
      received: num(collections.received),
      refunded: num(collections.refunded),
      net: num(collections.net),
      payments: num(collections.payments),
      byMethod: methodTotals(collections.byMethod),
    },
    live: live
      ? {
          pipeline: {
            reserved: num(pipeline.reserved),
            delivered: num(pipeline.delivered),
            paidOff: num(pipeline.paidOff),
            reservedMedianAgeDays: numOrNull(pipeline.reservedMedianAgeDays),
            reservedOldestAgeDays: numOrNull(pipeline.reservedOldestAgeDays),
          },
          portfolio: {
            sales: num(portfolio.sales),
            outstanding: num(portfolio.outstanding),
            overdue: num(portfolio.overdue),
            collectionRate: numOrNull(portfolio.collectionRate),
            par: { par1: numOrNull(par.par1), par7: numOrNull(par.par7), par30: numOrNull(par.par30) },
            aging: list(portfolio.aging, (row) => ({
              bucket: str(row.bucket),
              sales: num(row.sales),
              balance: num(row.balance),
              overdue: num(row.overdue),
            })),
            expectedNext: num(portfolio.expectedNext),
          },
          notRiding: capped(live.notRiding, "sales", (row) => ({
            saleId: num(row.saleId),
            saleNumber: str(row.saleNumber),
            bikeId: num(row.bikeId),
            plateNumber: strOrNull(row.plateNumber),
            ownerId: num(row.ownerId),
            ownerName: str(row.ownerName),
            ownerPhone: strOrNull(row.ownerPhone),
            handedOverAt: str(row.handedOverAt),
            lastSwapAt: strOrNull(row.lastSwapAt),
            daysSinceSwap: numOrNull(row.daysSinceSwap),
            overdueAmount: num(row.overdueAmount),
            daysOverdue: num(row.daysOverdue),
          })),
          stock: { bikesInStock: num(stock.bikesInStock), heldBySales: num(stock.heldBySales), free: num(stock.free) },
        }
      : null,
  };
}
