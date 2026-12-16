"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { batteryIsNonAssignable } from "@/lib/battery-status";
import { translateEnum } from "@/lib/i18n/translate";
import { PERMISSIONS } from "@/lib/permission-strings";
import { isOwnerRider, RIDER_DIRECTORY_PATH, riderDirectoryRows, riderFleetOwnerId, type RiderDirectoryFields } from "@/lib/rider-list-format";
import {
  cents,
  formatSaleDate,
  formatSaleMoney,
  handoverShortfallCents,
  isOverdue,
  newIdempotencyKey,
  SALE_PAYMENT_METHODS,
  saleBikeLabel,
  type SaleDetail,
  type SalePaymentMethod,
} from "@/lib/sales";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { userDisplayName } from "@/lib/user-display";
import { walletUserLabel } from "@/lib/wallet-row-helpers";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import { Modal } from "./modal";

export type SaleAction = "payment" | "handover" | "cancel";

type SaleDetailModalProps = {
  saleId: number | null;
  /** Opens with one action form showing. */
  initialAction?: SaleAction | null;
  permissions: readonly string[];
  onClose: () => void;
  /** After any change: the panel reloads and toasts. */
  onChanged?: (action: SaleAction) => void;
};

type BatteryOption = { id: number; serialNumber: string; soc?: number };
type RiderOption = { id: number; label: string };

export function SaleDetailModal({ saleId, initialAction, permissions, onClose, onChanged }: SaleDetailModalProps) {
  const { t, locale } = useLocale();
  const [loadedSale, setSale] = useState<SaleDetail | null>(null);
  // Until the opened sale has loaded, show nothing from the previously opened one.
  const sale = loadedSale?.id === saleId ? loadedSale : null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<SaleAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);

  // Payment
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<SalePaymentMethod>("cash");
  const [reference, setReference] = useState("");
  // Handover
  const [batteries, setBatteries] = useState<BatteryOption[]>([]);
  const [fleetRiders, setFleetRiders] = useState<RiderOption[]>([]);
  const [batteryId, setBatteryId] = useState<number | null>(null);
  const [riderId, setRiderId] = useState<string>("");
  // Cancel
  const [reason, setReason] = useState("");
  const [refund, setRefund] = useState(true);

  const formRef = useRef<HTMLFormElement>(null);

  // Each action step starts on its first field.
  useEffect(() => {
    if (action) {
      formRef.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
    }
  }, [action, sale?.id]);

  const money = (value: string | number | null | undefined) => formatSaleMoney(value, locale, sale?.currency);
  const can = (permission: string) => userMayUsePermission(permissions, permission);

  const load = useCallback(async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authFetch(`/sales/${id}`);
      if (!response.ok) {
        setError(await userMessageFromResponse("load", response));
        return null;
      }
      const data = (await response.json()) as SaleDetail;
      setSale(data);
      return data;
    } catch {
      setError(userMessageForNetwork("load"));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const openAction = useCallback(
    (next: SaleAction | null, current: SaleDetail | null) => {
      setAction(next);
      setError(null);
      setIdempotencyKey(newIdempotencyKey());
      if (!current || !next) {
        return;
      }
      if (next === "payment") {
        // Suggest what unlocks handover, otherwise the next uncovered instalment, capped at the balance.
        const shortfall = current.status === "reserved" ? handoverShortfallCents(current) : 0;
        const balance = cents(current.arrears.balance);
        const nextInstalment = current.schedule.find((i) => cents(i.cumulativeDue) > cents(current.amountPaid));
        const suggestion =
          shortfall > 0
            ? shortfall
            : nextInstalment
              ? Math.min(cents(nextInstalment.cumulativeDue) - cents(current.amountPaid), balance)
              : balance;
        setAmount(suggestion > 0 ? (suggestion / 100).toFixed(2) : "");
        setMethod("cash");
        setReference("");
      } else if (next === "handover") {
        setBatteryId(null);
        setRiderId(current.riderUserId != null ? String(current.riderUserId) : "");
        void (async () => {
          try {
            const [packsResponse, ridersResponse] = await Promise.all([
              authFetch("/inventory?kind=battery"),
              authFetch(RIDER_DIRECTORY_PATH),
            ]);
            if (packsResponse.ok) {
              const rows = (await packsResponse.json()) as { battery?: Record<string, unknown> | null }[];
              setBatteries(
                rows
                  .map((row) => row.battery)
                  .filter((pack): pack is Record<string, unknown> => !!pack && typeof pack.id === "number")
                  .filter((pack) => !batteryIsNonAssignable(pack.status as string))
                  .map((pack) => ({
                    id: pack.id as number,
                    serialNumber: typeof pack.serialNumber === "string" ? pack.serialNumber : `#${String(pack.id)}`,
                    soc: typeof pack.soc === "number" ? pack.soc : undefined,
                  })),
              );
            }
            if (ridersResponse.ok) {
              setFleetRiders(
                riderDirectoryRows<Record<string, unknown> & RiderDirectoryFields>(await ridersResponse.json())
                  .filter((row) => typeof row.id === "number" && !isOwnerRider(row) && riderFleetOwnerId(row) === current.ownerId)
                  .map((row) => ({ id: row.id as number, label: walletUserLabel(row) })),
              );
            }
          } catch {
            setError(userMessageForNetwork("load"));
          }
        })();
      } else {
        setReason("");
        setRefund(cents(current.amountPaid) > 0);
      }
    },
    [],
  );

  useEffect(() => {
    if (saleId == null) {
      return;
    }
    let active = true;
    queueMicrotask(() => {
      void load(saleId).then((data) => {
        if (active) {
          openAction(initialAction ?? null, data);
        }
      });
    });
    return () => {
      active = false;
    };
  }, [saleId, initialAction, load, openAction]);

  const post = async (path: string, body: Record<string, unknown>, done: SaleAction) => {
    if (!sale) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await authFetch(`/sales/${sale.id}/${path}`, { method: "POST", body: JSON.stringify(body) });
      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        return;
      }
      setSale((await response.json()) as SaleDetail);
      setAction(null);
      onChanged?.(done);
    } catch {
      const message = userMessageForNetwork("create");
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!sale || !action) {
      return;
    }
    if (action === "payment") {
      void post(
        "payments",
        { amount: Number(amount), method, reference: reference.trim() || undefined, idempotencyKey },
        "payment",
      );
    } else if (action === "handover") {
      if (batteryId == null) {
        setError(t("sales.handover.selectBattery"));
        return;
      }
      void post("handover", { batteryId, riderUserId: riderId ? Number(riderId) : null }, "handover");
    } else {
      void post("cancel", { reason: reason.trim(), refund }, "cancel");
    }
  };

  const open = saleId != null;
  const acceptsPayments = sale != null && (sale.status === "reserved" || sale.status === "delivered") && cents(sale.arrears.balance) > 0;
  const shortfall = sale?.status === "reserved" ? handoverShortfallCents(sale) : 0;
  const canPay = acceptsPayments && can(PERMISSIONS.sales.write);
  const canHandOver = sale?.status === "reserved" && can(PERMISSIONS.sales.handover);
  const canCancel = sale?.status === "reserved" && can(PERMISSIONS.sales.cancel);
  const issueMovement = sale?.movements.find((m) => m.kind === "issue_to_owner");
  const overdue = sale != null && isOverdue(sale);
  const formId = "sale-action-form";
  const shortfallHintId = "sale-handover-shortfall";

  const actionTitle: Record<SaleAction, string> = {
    payment: t("sales.payment.title"),
    handover: t("sales.handover.title"),
    cancel: t("sales.cancel.title"),
  };
  const submitLabel: Record<SaleAction, string> = {
    payment: t("sales.payment.submit"),
    handover: t("sales.handover.submit"),
    cancel: t("sales.cancel.submit"),
  };

  const title = !sale
    ? t("sales.detail.loading")
    : action
      ? t("sales.detail.stepTitle", { action: actionTitle[action], saleNumber: sale.saleNumber })
      : t("sales.detail.title", { saleNumber: sale.saleNumber });

  const row = (label: string, value: React.ReactNode) => (
    <li key={label}>
      <span>{label}</span>
      <strong>{value}</strong>
    </li>
  );

  const coveredCount = sale ? sale.schedule.filter((i) => cents(sale.amountPaid) >= cents(i.cumulativeDue)).length : 0;

  const overviewFooter = sale ? (
    <>
      <button type="button" className="btn" onClick={onClose}>
        {t("sales.detail.close")}
      </button>
      {canHandOver ? (
        <button
          type="button"
          className={shortfall === 0 ? "btn primary" : "btn"}
          disabled={shortfall > 0}
          aria-describedby={shortfall > 0 ? shortfallHintId : undefined}
          onClick={() => openAction("handover", sale)}
        >
          {t("sales.action.handover")}
        </button>
      ) : null}
      {canPay ? (
        <button
          type="button"
          className={canHandOver && shortfall === 0 ? "btn" : "btn primary"}
          onClick={() => openAction("payment", sale)}
        >
          {t("sales.action.payment")}
        </button>
      ) : null}
    </>
  ) : (
    <button type="button" className="btn" onClick={onClose}>
      {t("sales.detail.close")}
    </button>
  );

  const stepFooter = action ? (
    <>
      <button type="button" className="btn" onClick={() => openAction(null, sale)} disabled={busy}>
        {t("common.back")}
      </button>
      <button
        type="submit"
        form={formId}
        className={action === "cancel" ? "btn btn-danger" : "btn primary"}
        disabled={busy || !sale || (action === "handover" && shortfall > 0)}
      >
        {busy ? t("sales.working") : submitLabel[action]}
      </button>
    </>
  ) : null;

  return (
    <Modal
      open={open}
      size={action ? "md" : "xl"}
      title={title}
      headerExtra={sale && !action ? <Badge status={sale.status} /> : null}
      onClose={onClose}
      busy={busy}
      dirty={action ? undefined : false}
      error={error}
      footerStart={
        sale && !action && canCancel ? (
          <button type="button" className="btn danger" onClick={() => openAction("cancel", sale)}>
            {t("sales.action.cancel")}
          </button>
        ) : null
      }
      footer={action ? stepFooter : overviewFooter}
    >
      {loading && !sale ? <p className="sub">{t("sales.detail.loading")}</p> : null}

      {sale && !action ? (
        <>
          <section className="stats stats--compact" aria-label={t("sales.detail.figures")}>
            <article className="card stat">
              <span>{t("sales.detail.total")}</span>
              <strong>{money(sale.totalPrice)}</strong>
              <small>{sale.paymentPlan === "instalment" && sale.instalmentFrequency
                ? t("sales.planInstalments", {
                    count: sale.instalmentCount ?? 0,
                    amount: money(sale.instalmentAmount),
                    frequency: translateEnum(locale, sale.instalmentFrequency),
                  })
                : translateEnum(locale, sale.paymentPlan)}</small>
            </article>
            <article className="card stat">
              <span>{t("sales.detail.paid")}</span>
              <strong>{money(sale.amountPaid)}</strong>
              <small>{t("sales.detail.paymentCount", { count: sale.payments.filter((p) => p.kind === "payment").length })}</small>
            </article>
            <article className={cents(sale.arrears.balance) === 0 ? "card stat stat--success" : "card stat"}>
              <span>{t("sales.detail.balance")}</span>
              <strong>{money(sale.arrears.balance)}</strong>
              {sale.status === "delivered" ? <small>{t("sales.detail.dueToDateShort", { amount: money(sale.arrears.dueToDate) })}</small> : null}
            </article>
            {overdue ? (
              <article className="card stat stat--danger">
                <span>{t("sales.detail.overdue")}</span>
                <strong>{money(sale.arrears.overdueAmount)}</strong>
                <small>{t("sales.detail.daysOverdueShort", { days: sale.arrears.daysOverdue })}</small>
              </article>
            ) : sale.arrears.nextDueDate ? (
              <article className="card stat">
                <span>{t("sales.detail.nextDue")}</span>
                <strong>{formatSaleDate(sale.arrears.nextDueDate, locale)}</strong>
              </article>
            ) : sale.paidOffAt ? (
              <article className="card stat stat--success">
                <span>{t("sales.detail.paidOff")}</span>
                <strong>{formatSaleDate(sale.paidOffAt, locale)}</strong>
              </article>
            ) : null}
          </section>

          {shortfall > 0 && canHandOver ? (
            <div className="alert" id={shortfallHintId}>
              {t("sales.detail.needsBeforeHandover", { amount: money(shortfall / 100) })}
            </div>
          ) : null}

          <div className="detail-grid">
            <div className="record-detail-summary" role="region" aria-label={t("sales.detail.summary")}>
              <p className="record-detail-summary-label">{t("sales.detail.summary")}</p>
              <ul className="record-detail-summary-list">
                {row(t("sales.detail.owner"), sale.owner?.name ?? "—")}
                {row(t("sales.detail.bike"), sale.bike ? `${saleBikeLabel(sale.bike)} · ${sale.bike.model}` : "—")}
                {row(
                  t("sales.detail.rider"),
                  sale.rider
                    ? `${userDisplayName(sale.rider)}${sale.buyerRides ? ` (${t("sales.buyerRides")})` : ""}`
                    : t("sales.detail.riderNone"),
                )}
                {row(t("sales.detail.soldBy"), sale.salesManager ? userDisplayName(sale.salesManager) : "—")}
                {row(t("sales.detail.created"), formatSaleDate(sale.createdAt, locale))}
                {sale.handedOverAt ? row(t("sales.detail.handedOver"), formatSaleDate(sale.handedOverAt, locale)) : null}
                {issueMovement
                  ? row(t("sales.detail.issuedFromStock"), t("sales.detail.movementRef", { id: issueMovement.id }))
                  : null}
                {sale.warrantyEndsAt ? row(t("sales.detail.warrantyEnds"), formatSaleDate(sale.warrantyEndsAt, locale)) : null}
                {sale.cancelledAt ? row(t("sales.detail.cancelled"), formatSaleDate(sale.cancelledAt, locale)) : null}
                {sale.cancelReason ? row(t("sales.detail.cancelReason"), sale.cancelReason) : null}
                {sale.notes ? row(t("sales.detail.notes"), sale.notes) : null}
              </ul>
            </div>

            <div className="record-detail-summary" role="region" aria-label={t("sales.detail.terms")}>
              <p className="record-detail-summary-label">{t("sales.detail.terms")}</p>
              <ul className="record-detail-summary-list">
                {row(t("sales.detail.plan"), translateEnum(locale, sale.paymentPlan))}
                {row(t("sales.detail.listPrice"), money(sale.listPrice))}
                {cents(sale.discountAmount) > 0 ? row(t("sales.detail.discount"), `−${money(sale.discountAmount)}`) : null}
                {row(t("sales.detail.total"), money(sale.totalPrice))}
                {sale.paymentPlan === "instalment" ? row(t("sales.detail.deposit"), money(sale.depositAmount)) : null}
                {sale.paymentPlan === "instalment" && sale.instalmentFrequency
                  ? row(
                      t("sales.detail.instalments"),
                      t("sales.planInstalments", {
                        count: sale.instalmentCount ?? 0,
                        amount: money(sale.instalmentAmount),
                        frequency: translateEnum(locale, sale.instalmentFrequency),
                      }),
                    )
                  : null}
                {sale.firstDueDate ? row(t("sales.detail.firstDue"), formatSaleDate(sale.firstDueDate, locale)) : null}
              </ul>
            </div>
          </div>

          {sale.schedule.length > 0 ? (
            <details className="detail-section" open={sale.schedule.length <= 6}>
              <summary className="detail-section-head">
                <h3>{t("sales.detail.schedule")}</h3>
                <span>{t("sales.detail.scheduleProgress", { covered: coveredCount, count: sale.schedule.length })}</span>
              </summary>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{t("sales.detail.scheduleNumber")}</th>
                      <th>{t("sales.detail.scheduleDue")}</th>
                      <th className="right">{t("sales.detail.scheduleAmount")}</th>
                      <th className="right">{t("sales.detail.scheduleCumulative")}</th>
                      <th>{t("sales.detail.scheduleCovered")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.schedule.map((instalment) => (
                      <tr key={instalment.number}>
                        <td>{instalment.number}</td>
                        <td>{formatSaleDate(instalment.dueDate, locale)}</td>
                        <td className="right">{money(instalment.amount)}</td>
                        <td className="right">{money(instalment.cumulativeDue)}</td>
                        <td>{cents(sale.amountPaid) >= cents(instalment.cumulativeDue) ? t("sales.yes") : t("sales.no")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}

          <section className="detail-section">
            <div className="detail-section-head">
              <h3>{t("sales.detail.payments")}</h3>
              {sale.payments.length > 0 ? <span>{sale.payments.length}</span> : null}
            </div>
            {sale.payments.length === 0 ? (
              <p className="empty-note">{t("sales.detail.noPayments")}</p>
            ) : (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{t("sales.detail.paymentDate")}</th>
                      <th>{t("sales.detail.paymentMethod")}</th>
                      <th>{t("sales.detail.paymentReference")}</th>
                      <th className="right">{t("sales.detail.paymentAmount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{formatSaleDate(payment.createdAt, locale)}</td>
                        <td>
                          {translateEnum(locale, payment.method)}
                          {payment.kind === "refund" ? ` · ${translateEnum(locale, "refund")}` : ""}
                        </td>
                        <td>{payment.reference ?? "—"}</td>
                        <td className="right">
                          {payment.kind === "refund" ? "−" : ""}
                          {money(payment.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {sale && action ? (
        <>
          <div className="detail-context">
            <span>
              <strong>{sale.saleNumber}</strong>
            </span>
            <span>{sale.owner?.name ?? "—"}</span>
            <span>
              {t("sales.detail.balance")}: <strong>{money(sale.arrears.balance)}</strong>
            </span>
          </div>

          {action === "handover" && shortfall > 0 ? (
            <div className="alert alert--warning">
              {t("sales.detail.needsBeforeHandover", { amount: money(shortfall / 100) })}
            </div>
          ) : null}

          <form id={formId} ref={formRef} className="form form-modal-panel" onSubmit={submit}>
            {action === "payment" ? (
              <>
                <div className="field-row">
                  <label className="field">
                    <span>{t("sales.payment.amount")}</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="0.01"
                      max={Number(sale.arrears.balance)}
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>{t("sales.payment.method")}</span>
                    <select value={method} onChange={(e) => setMethod(e.target.value as SalePaymentMethod)}>
                      {SALE_PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {translateEnum(locale, m)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="field">
                  <span>
                    {method === "cash"
                      ? t("sales.payment.receiptNumber")
                      : method === "wallet"
                        ? t("sales.payment.reference")
                        : t("sales.payment.referenceRequired")}
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    required={method !== "wallet"}
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                  />
                </label>
                {method === "wallet" ? <p className="sub">{t("sales.payment.walletHint")}</p> : null}
              </>
            ) : null}

            {action === "handover" ? (
              <>
                <label className="field">
                  <span>{t("sales.handover.battery")}</span>
                  <select value={batteryId ?? ""} required onChange={(e) => setBatteryId(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">
                      {batteries.length === 0 ? t("sales.handover.noBatteries") : t("sales.handover.batteryPlaceholder")}
                    </option>
                    {batteries.map((pack) => (
                      <option key={pack.id} value={pack.id}>
                        {pack.serialNumber}
                        {pack.soc != null ? ` · ${pack.soc}%` : ""}
                      </option>
                    ))}
                  </select>
                  <small className="sub">{t("sales.handover.batteryHint")}</small>
                </label>
                <label className="field">
                  <span>{t("sales.handover.rider")}</span>
                  <select value={riderId} onChange={(e) => setRiderId(e.target.value)}>
                    <option value="">{t("sales.handover.noRider")}</option>
                    {sale.owner?.userId != null ? (
                      <option value={sale.owner.userId}>
                        {sale.owner.name} ({t("sales.buyerRides")})
                      </option>
                    ) : null}
                    {fleetRiders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : null}

            {action === "cancel" ? (
              <>
                <label className="field">
                  <span>{t("sales.cancel.reason")}</span>
                  <textarea rows={3} minLength={3} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
                {cents(sale.amountPaid) > 0 ? (
                  <label className="field field-checkbox">
                    <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
                    <span>{t("sales.cancel.refund", { amount: money(sale.amountPaid) })}</span>
                  </label>
                ) : null}
                <p className="sub">{t("sales.cancel.hint")}</p>
              </>
            ) : null}
          </form>
        </>
      ) : null}
    </Modal>
  );
}
