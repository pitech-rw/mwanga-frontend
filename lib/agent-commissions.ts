import { DEFAULT_CURRENCY } from "./default-currency";

/** One top-up on `GET /agents/me/commissions`, newest first. */
export type MyCommissionRow = {
  receiptNumber: string;
  createdAt: string;
  customerKind: "rider" | "owner";
  customerName: string;
  cashCollected: number;
  /** The rate this top-up was paid at (basis points: 200 = 2%). */
  rateBps: number;
  commission: number;
};

export type MyCommissionReport = {
  currency: string;
  /** The rate in force now. */
  rateBps: number;
  totals: { topUps: number; cashCollected: number; commission: number };
  rows: MyCommissionRow[];
  /** More top-ups than the server lists: only the newest rows are here; totals cover them all. */
  truncated: boolean;
};

/** One agent on `GET /reconciliation/agent-commissions`. */
export type AgentCommissionSummary = {
  agentId: number;
  name: string;
  status: string;
  currency: string;
  topUps: number;
  cashCollected: number;
  commission: number;
  floatOnHand: number;
};

export type AgentCommissionsReport = {
  currency: string;
  totals: { agents: number; topUps: number; cashCollected: number; commission: number };
  agents: AgentCommissionSummary[];
};

/** `GET /reconciliation/agents/:id/statement`. */
export type AgentStatement = {
  currency: string;
  floatBought: number;
  cashCollectedLedger: number;
  cashCollectedReceipts: number;
  walletCreditIssued: number;
  promoAbsorbedByCompany: number;
  commissionEarnedLedger: number;
  commissionOnReceipts: number;
  otherMovements: number;
  floatOnHand: number;
  receiptCount: number;
  receiptsMatchLedger: boolean;
  commissionMatchesLedger: boolean;
  /** Only computed over the full history (no period); `null` otherwise. */
  reconciled: boolean | null;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

export function parseMyCommissionReport(data: unknown): MyCommissionReport {
  const record = asRecord(data);
  const totals = asRecord(record.totals);
  return {
    currency: asText(record.currency, DEFAULT_CURRENCY),
    rateBps: asNumber(record.rateBps),
    totals: {
      topUps: asNumber(totals.topUps),
      cashCollected: asNumber(totals.cashCollected),
      commission: asNumber(totals.commission),
    },
    rows: asRows(record.rows).map((row) => ({
      receiptNumber: asText(row.receiptNumber),
      createdAt: asText(row.createdAt),
      customerKind: row.customerKind === "owner" ? "owner" : "rider",
      customerName: asText(row.customerName),
      cashCollected: asNumber(row.cashCollected),
      rateBps: asNumber(row.rateBps),
      commission: asNumber(row.commission),
    })),
    truncated: record.truncated === true,
  };
}

export function parseAgentCommissionsReport(data: unknown): AgentCommissionsReport {
  const record = asRecord(data);
  const totals = asRecord(record.totals);
  return {
    currency: asText(record.currency, DEFAULT_CURRENCY),
    totals: {
      agents: asNumber(totals.agents),
      topUps: asNumber(totals.topUps),
      cashCollected: asNumber(totals.cashCollected),
      commission: asNumber(totals.commission),
    },
    agents: asRows(record.agents).map((row) => ({
      agentId: asNumber(row.agentId),
      name: asText(row.name),
      status: asText(row.status),
      currency: asText(row.currency, DEFAULT_CURRENCY),
      topUps: asNumber(row.topUps),
      cashCollected: asNumber(row.cashCollected),
      commission: asNumber(row.commission),
      floatOnHand: asNumber(row.floatOnHand),
    })),
  };
}

export function parseAgentStatement(data: unknown): AgentStatement {
  const record = asRecord(data);
  return {
    currency: asText(record.currency, DEFAULT_CURRENCY),
    floatBought: asNumber(record.floatBought),
    cashCollectedLedger: asNumber(record.cashCollectedLedger),
    cashCollectedReceipts: asNumber(record.cashCollectedReceipts),
    walletCreditIssued: asNumber(record.walletCreditIssued),
    promoAbsorbedByCompany: asNumber(record.promoAbsorbedByCompany),
    commissionEarnedLedger: asNumber(record.commissionEarnedLedger),
    commissionOnReceipts: asNumber(record.commissionOnReceipts),
    otherMovements: asNumber(record.otherMovements),
    floatOnHand: asNumber(record.floatOnHand),
    receiptCount: asNumber(record.receiptCount),
    receiptsMatchLedger: record.receiptsMatchLedger === true,
    commissionMatchesLedger: record.commissionMatchesLedger === true,
    reconciled: typeof record.reconciled === "boolean" ? record.reconciled : null,
  };
}

export function formatCommissionMoney(amount: number, locale: string, currency: string = DEFAULT_CURRENCY): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
  } catch {
    // Not an ISO 4217 code: show the plain amount and whatever the server sent.
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** Basis points as a percentage: 200 → "2%", 125 → "1.25%". */
export function formatCommissionRate(rateBps: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(rateBps / 10_000);
}
