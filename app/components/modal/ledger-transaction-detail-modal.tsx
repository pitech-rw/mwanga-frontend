"use client";

import { useLocale } from "@/app/components/misc/locale";
import { ReceiptView } from "@/app/components/misc/receipt-view";
import { SlideOverDrawer } from "@/app/components/misc/slide-over-drawer";
import type { LedgerTransactionRow } from "@/app/components/misc/ledger-transaction-list";
import type { ReceiptSource } from "@/lib/agent-receipts";
import { translateEnum } from "@/lib/i18n/translate";

type LedgerTransactionDetailModalProps = {
  open: boolean;
  transaction: LedgerTransactionRow | null;
  /** When set, an agent top-up shows its receipt (the top-up's reference is the receipt number). */
  receiptSource?: ReceiptSource;
  onClose: () => void;
};

/** Read-only, so it opens as a side drawer: the transaction list stays in view. */
export function LedgerTransactionDetailModal({
  open,
  transaction,
  receiptSource,
  onClose,
}: LedgerTransactionDetailModalProps) {
  const { t, locale } = useLocale();
  if (!transaction) {
    return null;
  }

  const formatAmount = (value: string | number): string => {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value);
  };
  const lineAccountLabel = (line: NonNullable<LedgerTransactionRow["lines"]>[number]): string => {
    if (line.companyAccountId != null) {
      return t("modals.ledgerTx.companyAccount", { id: line.companyAccountId });
    }
    if (line.walletId != null) {
      return t("modals.ledgerTx.wallet", { id: line.walletId });
    }
    if (line.revenueAccountId != null) {
      return t("modals.ledgerTx.revenueAccount", { id: line.revenueAccountId });
    }
    return "—";
  };

  const ref = transaction.externalReference?.trim();
  const kind = translateEnum(locale, transaction.kind);
  const method = transaction.fundingMethod?.trim();
  const receiptNumber = receiptSource && transaction.kind === "agent_topup" && ref ? ref : null;

  return (
    <SlideOverDrawer
      open={open}
      title={t("modals.ledgerTx.titleRef", { ref: transaction.reference })}
      description={kind}
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("common.close")}
        </button>
      }
    >
      <div className="record-detail record-detail-panel">
        <div className="record-detail-summary" role="region" aria-label={t("recordDetail.summary")}>
          <p className="record-detail-summary-label">{t("recordDetail.summary")}</p>
          <ul className="record-detail-summary-list">
            <li>
              <span>{t("modals.ledgerTx.entryReference")}</span>
              <strong className="mono">{transaction.reference}</strong>
            </li>
            <li>
              <span>{t("modals.ledgerTx.transactionId")}</span>
              <strong>{transaction.id}</strong>
            </li>
            <li>
              <span>{t("modals.ledgerTx.type")}</span>
              <strong>{kind}</strong>
            </li>
            <li>
              <span>{t("modals.ledgerTx.created")}</span>
              <strong>{new Date(transaction.createdAt).toLocaleString(locale)}</strong>
            </li>
            <li>
              <span>{t("modals.ledgerTx.method")}</span>
              <strong>{method ? translateEnum(locale, method) : "—"}</strong>
            </li>
            {transaction.payerPhone?.trim() ? (
              <li>
                <span>{t("modals.ledgerTx.number")}</span>
                <strong>{transaction.payerPhone.trim()}</strong>
              </li>
            ) : null}
            <li>
              <span>{t("modals.ledgerTx.externalReference")}</span>
              <strong>{ref || "—"}</strong>
            </li>
            {transaction.reversesTransactionId != null ? (
              <li>
                <span>{t("modals.ledgerTx.reverses")}</span>
                <strong>{t("modals.ledgerTx.reversesId", { id: transaction.reversesTransactionId })}</strong>
              </li>
            ) : null}
            <li>
              <span>{t("modals.ledgerTx.description")}</span>
              <strong>{transaction.description?.trim() || "—"}</strong>
            </li>
          </ul>
        </div>

        {transaction.lines && transaction.lines.length > 0 ? (
          <>
            <p className="record-detail-fields-label">{t("modals.ledgerTx.lines")}</p>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t("modals.ledgerTx.direction")}</th>
                    <th className="right">{t("modals.ledgerTx.amount")}</th>
                    <th>{t("modals.ledgerTx.account")}</th>
                  </tr>
                </thead>
                <tbody>
                  {transaction.lines.map((line, index) => (
                    <tr key={`${transaction.id}-line-${index}`}>
                      <td>{translateEnum(locale, line.direction)}</td>
                      <td className="right">{formatAmount(line.amount)}</td>
                      <td>{lineAccountLabel(line)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        {receiptNumber && receiptSource ? (
          <section aria-label={t("receipts.title")}>
            <p className="record-detail-fields-label">{t("receipts.title")}</p>
            <ReceiptView key={receiptNumber} receiptNumber={receiptNumber} source={receiptSource} />
          </section>
        ) : null}
      </div>
    </SlideOverDrawer>
  );
}
