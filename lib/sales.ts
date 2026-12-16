import { DEFAULT_CURRENCY } from "./default-currency";

/** Mirrors `SaleListView` / `SaleDetailView` from `server/src/sales/sale-read-view.ts`. */
export type SaleStatus = "reserved" | "delivered" | "paid_off" | "cancelled";
export type SalePaymentPlan = "full" | "instalment";
export type InstalmentFrequency = "daily" | "weekly" | "monthly";
export type SalePaymentMethod = "cash" | "mobile_money" | "bank_transfer" | "wallet";

export const SALE_STATUSES: readonly SaleStatus[] = ["reserved", "delivered", "paid_off", "cancelled"];
export const INSTALMENT_FREQUENCIES: readonly InstalmentFrequency[] = ["daily", "weekly", "monthly"];
export const SALE_PAYMENT_METHODS: readonly SalePaymentMethod[] = ["cash", "mobile_money", "bank_transfer", "wallet"];

export type SaleArrears = {
  dueToDate: string;
  amountPaid: string;
  balance: string;
  overdueAmount: string;
  nextDueDate: string | null;
  daysOverdue: number;
};

export type SaleRow = {
  id: number;
  saleNumber: string;
  ownerId: number;
  bikeId: number;
  salesManagerId: number;
  riderUserId: number | null;
  paymentPlan: SalePaymentPlan;
  currency: string;
  listPrice: string;
  discountAmount: string;
  totalPrice: string;
  depositAmount: string;
  instalmentAmount: string | null;
  instalmentFrequency: InstalmentFrequency | null;
  instalmentCount: number | null;
  firstDueDate: string | null;
  warrantyMonths: number | null;
  amountPaid: string;
  status: SaleStatus;
  notes: string | null;
  cancelReason: string | null;
  handedOverAt: string | null;
  paidOffAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  owner: { id: number; name: string; phone: string | null; email: string | null; userId: number | null; isRider: boolean } | null;
  bike: {
    id: number;
    plateNumber: string | null;
    serialNumber: string | null;
    chassisNumber: string | null;
    model: string;
  } | null;
  salesManager: { id: number; username: string; firstName: string; lastName: string } | null;
  rider: { id: number; username: string; firstName: string; lastName: string } | null;
  buyerRides: boolean;
  warrantyEndsAt: string | null;
  arrears: SaleArrears;
};

export type SalePaymentRow = {
  id: number;
  kind: "payment" | "refund";
  amount: string;
  method: SalePaymentMethod;
  reference: string | null;
  receivedById: number;
  createdAt: string;
};

export type SaleDetail = SaleRow & {
  payments: SalePaymentRow[];
  schedule: { number: number; dueDate: string; amount: string; cumulativeDue: string }[];
  movements: { id: number; kind: string; bikeId: number | null; batteryId: number | null; createdAt: string }[];
};

/** A sold bike's label: plate, else chassis (plates are optional), else its id. */
export function saleBikeLabel(bike: SaleRow["bike"]): string {
  if (!bike) {
    return "—";
  }
  return bike.plateNumber ?? bike.chassisNumber ?? `#${bike.id}`;
}

export function formatSaleMoney(
  amount: string | number | null | undefined,
  locale: string,
  currency: string = DEFAULT_CURRENCY,
): string {
  const value = typeof amount === "string" ? Number(amount) : (amount ?? 0);
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(Number.isFinite(value) ? value : 0);
}

export function formatSaleDate(value: string | null | undefined, locale: string): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(locale, { dateStyle: "medium" });
}

/** Money in cents, to compare amounts the API sends as decimal strings. */
export function cents(amount: string | number | null | undefined): number {
  const value = typeof amount === "string" ? Number(amount) : (amount ?? 0);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}

export function isOverdue(sale: Pick<SaleRow, "arrears">): boolean {
  return cents(sale.arrears.overdueAmount) > 0;
}

/** Amount still needed before handover (full price, or the deposit on an instalment plan). */
export function handoverShortfallCents(sale: SaleRow): number {
  const required = cents(sale.paymentPlan === "full" ? sale.totalPrice : sale.depositAmount);
  return Math.max(0, required - cents(sale.amountPaid));
}

/** A fresh client idempotency key, so a retried submit does not record twice. */
export function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
