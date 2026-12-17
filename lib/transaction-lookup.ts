import type { LedgerTransactionRow } from "@/app/components/misc/ledger-transaction-list";

/** Mirrors `server/src/lookup/transaction-lookup.types.ts`. */
export type LookupMatchedBy = "receiptNumber" | "saleNumber" | "ledgerReference" | "externalReference";

export type LookupLedgerEntry = LedgerTransactionRow & {
  reference: string;
  /** Reference of the entry this one reverses. */
  reverses: string | null;
  /** Reference of the entry that reverses this one. */
  reversedBy: string | null;
  lines: {
    direction: string;
    amount: number;
    walletId: number | null;
    companyAccountId: number | null;
    revenueAccountId: number | null;
  }[];
};

export type LookupPerson = { id: number; name: string; phone: string | null };

export type WalletActivityRow = {
  reference: string;
  kind: string;
  createdAt: string;
  description: string | null;
  /** Signed for the wallet: credit +, debit −. */
  amount: number;
};

export type TopUpLookup = {
  receiptNumber: string;
  issuedAt: string;
  reprintCount: number;
  currency: string;
  amounts: {
    cashCollected: number;
    discountAmount: number;
    discountCode: string | null;
    taxAmount: number;
    walletCredit: number;
    commissionAmount: number;
    commissionRateBps: number;
  };
  agent: LookupPerson & { status: string };
  customer: LookupPerson & { kind: "rider" | "owner" };
  wallet: { id: number; balanceBefore: number; balanceAfter: number; currentBalance: number };
  transaction: LookupLedgerEntry;
  walletActivityAfter: { rows: WalletActivityRow[]; truncated: boolean };
};

export type SaleLookup = {
  id: number;
  saleNumber: string;
  status: string;
  currency: string;
  totalPrice: number;
  amountPaid: number;
  owner: LookupPerson | null;
  payment: {
    kind: "payment" | "refund";
    method: string;
    amount: number;
    reference: string | null;
    ledgerReference: string;
    createdAt: string;
  } | null;
};

export type LedgerLookup = {
  transaction: LookupLedgerEntry;
  wallets: { walletId: number; kind: "rider" | "owner" | "agent" | null; holderId: number | null; name: string | null }[];
  swap: {
    id: number;
    status: string;
    paymentStatus: string;
    fee: number;
    createdAt: string;
    station: { id: number; code: string; name: string } | null;
    rider: LookupPerson | null;
  } | null;
};

export type TransactionLookupResult =
  | { kind: "topUp"; matchedBy: LookupMatchedBy; topUp: TopUpLookup }
  | { kind: "sale"; matchedBy: LookupMatchedBy; sale: SaleLookup }
  | { kind: "ledger"; matchedBy: LookupMatchedBy; ledger: LedgerLookup };

export function transactionLookupPath(q: string): string {
  return `/transactions/lookup?q=${encodeURIComponent(q.trim())}`;
}

const MATCHED_BY = new Set<LookupMatchedBy>(["receiptNumber", "saleNumber", "ledgerReference", "externalReference"]);

const isRecord = (value: unknown): value is Record<string, unknown> => value != null && typeof value === "object";

/** `null` when the response is not a lookup result this page knows how to show. */
export function parseTransactionLookup(data: unknown): TransactionLookupResult | null {
  if (!isRecord(data) || !MATCHED_BY.has(data.matchedBy as LookupMatchedBy)) {
    return null;
  }
  if (data.kind === "topUp" && isRecord(data.topUp) && isRecord(data.topUp.transaction)) {
    const topUp = data.topUp as TopUpLookup;
    const activity = isRecord(topUp.walletActivityAfter) ? topUp.walletActivityAfter : { rows: [], truncated: false };
    return {
      kind: "topUp",
      matchedBy: data.matchedBy as LookupMatchedBy,
      topUp: { ...topUp, walletActivityAfter: { rows: Array.isArray(activity.rows) ? activity.rows : [], truncated: activity.truncated === true } },
    };
  }
  if (data.kind === "sale" && isRecord(data.sale) && typeof data.sale.id === "number") {
    return { kind: "sale", matchedBy: data.matchedBy as LookupMatchedBy, sale: data.sale as SaleLookup };
  }
  if (data.kind === "ledger" && isRecord(data.ledger) && isRecord(data.ledger.transaction)) {
    const ledger = data.ledger as LedgerLookup;
    return {
      kind: "ledger",
      matchedBy: data.matchedBy as LookupMatchedBy,
      ledger: { ...ledger, wallets: Array.isArray(ledger.wallets) ? ledger.wallets : [] },
    };
  }
  return null;
}
