"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { formatCommissionMoney, formatCommissionRate } from "@/lib/agent-commissions";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { translateEnum } from "@/lib/i18n/translate";
import { PERMISSIONS } from "@/lib/permission-strings";
import { userMayUsePermission } from "@/lib/table-row-actions";
import {
  parseTransactionLookup,
  transactionLookupPath,
  type LedgerLookup,
  type SaleLookup,
  type TopUpLookup,
  type TransactionLookupResult,
} from "@/lib/transaction-lookup";
import { Badge } from "@/app/components/badge/badge";
import { IconSearch } from "@/app/components/icons/icon-set";
import { useLocale } from "@/app/components/misc/locale";
import { ReceiptView } from "@/app/components/misc/receipt-view";
import { LedgerTransactionDetailModal } from "@/app/components/modal/ledger-transaction-detail-modal";
import { SaleDetailModal } from "@/app/components/modal/sale-detail-modal";

type TransactionLookupPanelProps = {
  permissions: readonly string[];
  onForbidden?: () => void;
};

type Loaded = {
  /** Which search this answers: the number and the submit that asked for it. */
  key: string;
  q: string;
  result: TransactionLookupResult | null;
  notFound: boolean;
  error: string | null;
};

/** Puts the number in the page address (`?q=`): a lookup can be shared as a link, and Back returns to the last one. */
function pushQueryToAddress(q: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("q", q);
  window.history.pushState(null, "", url);
}

function Facts({ children }: { children: ReactNode }) {
  return (
    <div className="record-detail-summary">
      <ul className="record-detail-summary-list">{children}</ul>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li>
      <span>{label}</span>
      <strong>{children}</strong>
    </li>
  );
}

/** Support: find a transaction from the number a customer gives, and see what happened to it. */
export function TransactionLookupPanel({ permissions, onForbidden }: TransactionLookupPanelProps) {
  const { t } = useLocale();
  // The searched number lives in the address, so Back and shared links work.
  const q = useSearchParams().get("q")?.trim() ?? "";
  // Bumped on every submit, so searching the same number again fetches it afresh.
  const [attempt, setAttempt] = useState(0);
  const key = `${attempt}:${q}`;
  const [input, setInput] = useState(q);
  const [inputFor, setInputFor] = useState(q);
  if (inputFor !== q) {
    // The address changed (Back, or a link): show its number in the box.
    setInputFor(q);
    setInput(q);
  }
  // Tagged with the search it answers, so one search's answer never shows under another.
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!q) {
      return;
    }
    let active = true;
    const load = async () => {
      let next: Omit<Loaded, "key" | "q">;
      try {
        const response = await authFetch(transactionLookupPath(q));
        if (response.status === 403) {
          onForbidden?.();
          return;
        }
        if (response.status === 404) {
          next = { result: null, notFound: true, error: null };
        } else if (!response.ok) {
          next = { result: null, notFound: false, error: await userMessageFromResponse("load", response) };
        } else {
          const result = parseTransactionLookup(await response.json());
          next = { result, notFound: false, error: result ? null : t("lookup.unknownResult") };
        }
      } catch {
        next = { result: null, notFound: false, error: userMessageForNetwork("load") };
      }
      if (active) {
        setLoaded({ key, q, ...next });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [key, q, onForbidden, t]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = input.trim();
    if (next.length < 2) {
      return;
    }
    if (next !== q) {
      pushQueryToAddress(next);
    }
    setAttempt((n) => n + 1);
  };

  const current = q && loaded?.key === key ? loaded : null;
  const searching = q !== "" && current == null;
  const matchedBy = current?.result ? t(`lookup.matchedBy.${current.result.matchedBy}`) : "";

  return (
    <div className="revenue-screen lookup-screen">
      <p className="revenue-caption">{t("lookup.lead")}</p>

      <form className="lookup-search" onSubmit={submit} role="search">
        <label className="data-table-search lookup-search-field">
          <IconSearch size={16} aria-hidden="true" />
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t("lookup.placeholder")}
            aria-label={t("lookup.searchLabel")}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
        </label>
        <button type="submit" className="btn primary" disabled={searching || input.trim().length < 2}>
          {searching ? t("lookup.searching") : t("lookup.search")}
        </button>
      </form>

      {current?.notFound ? (
        <p className="resource-error" role="status">
          {t("lookup.notFound", { q: current.q })}
        </p>
      ) : null}
      {current?.error ? (
        <p className="resource-error" role="alert">
          {current.error}
        </p>
      ) : null}

      {current?.result?.kind === "topUp" ? <TopUpResult topUp={current.result.topUp} matchedBy={matchedBy} /> : null}
      {current?.result?.kind === "sale" ? (
        <SaleResult sale={current.result.sale} matchedBy={matchedBy} permissions={permissions} />
      ) : null}
      {current?.result?.kind === "ledger" ? <LedgerResult ledger={current.result.ledger} matchedBy={matchedBy} /> : null}
    </div>
  );
}

function TopUpResult({ topUp, matchedBy }: { topUp: TopUpLookup; matchedBy: string }) {
  const { t, locale } = useLocale();
  const money = (amount: number) => formatCommissionMoney(amount, locale, topUp.currency);
  const reversed = topUp.transaction.reversedBy != null;
  const activity = topUp.walletActivityAfter;
  return (
    <>
      <article className="card panel">
        <div className="panel-head">
          <div className="lookup-head">
            <h2>{t("lookup.topUp.title", { number: topUp.receiptNumber })}</h2>
            <span className={`badge ${reversed ? "danger" : "charge"}`}>
              {reversed ? t("lookup.status.reversed") : t("lookup.status.credited")}
            </span>
          </div>
          <span>{matchedBy}</span>
        </div>
        <div className="lookup-result">
          <Facts>
            <Fact label={t("lookup.topUp.issued")}>{new Date(topUp.issuedAt).toLocaleString(locale)}</Fact>
            <Fact label={t("lookup.topUp.agent")}>
              {topUp.agent.name || "—"} {topUp.agent.status !== "active" ? <Badge status={topUp.agent.status} /> : null}
            </Fact>
            <Fact label={t("lookup.topUp.agentPhone")}>{topUp.agent.phone || "—"}</Fact>
            <Fact label={t("lookup.topUp.customer")}>
              {topUp.customer.name || "—"} <Badge status={topUp.customer.kind} />
            </Fact>
            <Fact label={t("lookup.topUp.customerPhone")}>{topUp.customer.phone || "—"}</Fact>
            <Fact label={t("lookup.topUp.credited")}>{money(topUp.amounts.walletCredit)}</Fact>
            <Fact label={t("lookup.topUp.cashCollected")}>{money(topUp.amounts.cashCollected)}</Fact>
            {topUp.amounts.discountAmount > 0 ? (
              <Fact label={t("lookup.topUp.discount")}>
                {money(topUp.amounts.discountAmount)}
                {topUp.amounts.discountCode ? ` (${topUp.amounts.discountCode})` : ""}
              </Fact>
            ) : null}
            {topUp.amounts.taxAmount > 0 ? <Fact label={t("lookup.topUp.tax")}>{money(topUp.amounts.taxAmount)}</Fact> : null}
            <Fact label={t("lookup.topUp.wallet")}>{t("lookup.topUp.walletId", { id: topUp.wallet.id })}</Fact>
            <Fact label={t("lookup.topUp.balance")}>
              {t("lookup.topUp.balanceChange", {
                before: money(topUp.wallet.balanceBefore),
                after: money(topUp.wallet.balanceAfter),
              })}
            </Fact>
            <Fact label={t("lookup.topUp.currentBalance")}>{money(topUp.wallet.currentBalance)}</Fact>
            <Fact label={t("lookup.topUp.entry")}>
              <span className="mono">{topUp.transaction.reference}</span>
            </Fact>
            {reversed ? (
              <Fact label={t("lookup.topUp.reversedBy")}>
                <span className="mono">{topUp.transaction.reversedBy}</span>
              </Fact>
            ) : null}
            <Fact label={t("lookup.topUp.reprints")}>{topUp.reprintCount.toLocaleString(locale)}</Fact>
            <Fact label={t("lookup.topUp.commission")}>
              {topUp.amounts.commissionAmount > 0
                ? `${money(topUp.amounts.commissionAmount)} (${formatCommissionRate(topUp.amounts.commissionRateBps, locale)})`
                : "—"}
            </Fact>
          </Facts>
          <div>
            <p className="record-detail-summary-label">{t("lookup.topUp.receipt")}</p>
            <ReceiptView receiptNumber={topUp.receiptNumber} source="backOffice" />
          </div>
        </div>
      </article>

      <article className="card panel">
        <div className="panel-head">
          <h2>{t("lookup.activity.title")}</h2>
        </div>
        <p className="panel-lead">{t("lookup.activity.lead")}</p>
        {activity.rows.length === 0 ? (
          <p className="sub">{t("lookup.activity.empty")}</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t("lookup.activity.date")}</th>
                  <th>{t("lookup.activity.type")}</th>
                  <th>{t("lookup.activity.entry")}</th>
                  <th>{t("lookup.activity.description")}</th>
                  <th className="right">{t("lookup.activity.amount")}</th>
                </tr>
              </thead>
              <tbody>
                {activity.rows.map((row) => (
                  <tr key={row.reference}>
                    <td>{new Date(row.createdAt).toLocaleString(locale)}</td>
                    <td>{translateEnum(locale, row.kind)}</td>
                    <td className="mono">{row.reference}</td>
                    <td>{row.description || "—"}</td>
                    <td className="right">
                      {row.amount > 0 ? "+" : ""}
                      {money(row.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {activity.truncated ? (
          <p className="sub">{t("lookup.activity.truncated", { count: activity.rows.length })}</p>
        ) : null}
      </article>
    </>
  );
}

function SaleResult({ sale, matchedBy, permissions }: { sale: SaleLookup; matchedBy: string; permissions: readonly string[] }) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const money = (amount: number) => formatCommissionMoney(amount, locale, sale.currency);
  const payment = sale.payment;
  // Roles can be edited, so `receipts:read` does not guarantee `sales:read`.
  const canOpenSale = userMayUsePermission(permissions, PERMISSIONS.sales.read);
  return (
    <article className="card panel">
      <div className="panel-head">
        <div className="lookup-head">
          <h2>{t("lookup.sale.title", { number: sale.saleNumber })}</h2>
          <Badge status={sale.status} />
        </div>
        <span>{matchedBy}</span>
      </div>
      <div className="lookup-result lookup-result--single">
        <Facts>
          <Fact label={t("lookup.sale.owner")}>{sale.owner?.name || "—"}</Fact>
          <Fact label={t("lookup.sale.ownerPhone")}>{sale.owner?.phone || "—"}</Fact>
          <Fact label={t("lookup.sale.total")}>{money(sale.totalPrice)}</Fact>
          <Fact label={t("lookup.sale.paid")}>{money(sale.amountPaid)}</Fact>
          {payment ? (
            <>
              <Fact label={t("lookup.sale.payment")}>
                {t("lookup.sale.paymentLine", {
                  kind: translateEnum(locale, payment.kind),
                  method: translateEnum(locale, payment.method),
                  amount: money(payment.amount),
                })}
              </Fact>
              <Fact label={t("lookup.sale.paymentReference")}>{payment.reference || "—"}</Fact>
              <Fact label={t("lookup.sale.paymentEntry")}>
                <span className="mono">{payment.ledgerReference}</span>
              </Fact>
              <Fact label={t("lookup.sale.paymentDate")}>{new Date(payment.createdAt).toLocaleString(locale)}</Fact>
            </>
          ) : null}
        </Facts>
      </div>
      {canOpenSale ? (
        <>
          <div className="lookup-actions">
            <button type="button" className="btn" onClick={() => setOpen(true)}>
              {t("lookup.sale.open")}
            </button>
          </div>
          <SaleDetailModal saleId={open ? sale.id : null} permissions={permissions} onClose={() => setOpen(false)} />
        </>
      ) : null}
    </article>
  );
}

function LedgerResult({ ledger, matchedBy }: { ledger: LedgerLookup; matchedBy: string }) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const tx = ledger.transaction;
  const swap = ledger.swap;
  const amount = useCallback(
    (value: number) => value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );
  const total = tx.lines.filter((line) => line.direction === "debit").reduce((sum, line) => sum + Number(line.amount), 0);
  return (
    <article className="card panel">
      <div className="panel-head">
        <div className="lookup-head">
          <h2>{t("lookup.ledger.title")}</h2>
          <Badge status={tx.kind} />
          {tx.reversedBy ? <span className="badge danger">{t("lookup.status.reversed")}</span> : null}
        </div>
        <span>{matchedBy}</span>
      </div>
      <div className="lookup-result lookup-result--single">
        <Facts>
          <Fact label={t("lookup.ledger.entry")}>
            <span className="mono">{tx.reference}</span>
          </Fact>
          <Fact label={t("lookup.ledger.created")}>{new Date(tx.createdAt).toLocaleString(locale)}</Fact>
          <Fact label={t("lookup.ledger.type")}>{translateEnum(locale, tx.kind)}</Fact>
          <Fact label={t("lookup.activity.amount")}>{amount(total)}</Fact>
          <Fact label={t("lookup.ledger.external")}>{tx.externalReference || "—"}</Fact>
          {tx.fundingMethod ? (
            <Fact label={t("lookup.ledger.method")}>
              {translateEnum(locale, tx.fundingMethod)}
              {tx.payerPhone ? ` · ${tx.payerPhone}` : ""}
            </Fact>
          ) : null}
          <Fact label={t("lookup.ledger.description")}>{tx.description || "—"}</Fact>
          {ledger.wallets.map((wallet) => (
            <Fact key={wallet.walletId} label={t("lookup.ledger.wallet", { id: wallet.walletId })}>
              {wallet.name && wallet.kind
                ? t("lookup.ledger.walletHolder", { name: wallet.name, kind: translateEnum(locale, wallet.kind) })
                : "—"}
            </Fact>
          ))}
          {tx.reverses ? (
            <Fact label={t("lookup.ledger.reverses")}>
              <span className="mono">{tx.reverses}</span>
            </Fact>
          ) : null}
          {tx.reversedBy ? (
            <Fact label={t("lookup.ledger.reversedBy")}>
              <span className="mono">{tx.reversedBy}</span>
            </Fact>
          ) : null}
          {swap ? (
            <>
              <Fact label={t("lookup.ledger.swap")}>
                {t("lookup.ledger.swapLine", {
                  id: swap.id,
                  status: translateEnum(locale, swap.status),
                  fee: amount(swap.fee),
                })}
              </Fact>
              <Fact label={t("lookup.ledger.station")}>{swap.station ? `${swap.station.name} (${swap.station.code})` : "—"}</Fact>
              <Fact label={t("lookup.ledger.rider")}>
                {swap.rider ? `${swap.rider.name}${swap.rider.phone ? ` · ${swap.rider.phone}` : ""}` : "—"}
              </Fact>
            </>
          ) : null}
        </Facts>
      </div>
      <div className="lookup-actions">
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          {t("lookup.ledger.open")}
        </button>
      </div>
      <LedgerTransactionDetailModal open={open} transaction={open ? tx : null} onClose={() => setOpen(false)} />
    </article>
  );
}
