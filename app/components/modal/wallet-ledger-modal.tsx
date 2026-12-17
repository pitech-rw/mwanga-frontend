"use client";

import { useT } from "@/app/components/misc/locale";

import { useEffect, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch, getStoredUser } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permission-strings";
import { userMayUsePermission } from "@/lib/table-row-actions";
import type { AccountLedgerTarget } from "@/lib/wallet-row-helpers";
import { LedgerTransactionList, type LedgerTransactionRow } from "@/app/components/misc/ledger-transaction-list";
import { Modal } from "./modal";

type WalletLedgerModalProps = {
  open: boolean;
  account: AccountLedgerTarget | null;
  onClose: () => void;
};

export function WalletLedgerModal({ open, account, onClose }: WalletLedgerModalProps) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<LedgerTransactionRow[]>([]);

  useEffect(() => {
    if (!open || !account) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setTransactions([]);

    void (async () => {
      try {
        const response = await authFetch(account.transactionsPath);
        if (cancelled) {
          return;
        }
        if (!response.ok) {
          setError(await userMessageFromResponse("load", response));
          return;
        }
        const data = (await response.json()) as LedgerTransactionRow[];
        setTransactions(data);
      } catch {
        if (!cancelled) {
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, account]);

  if (!account) {
    return null;
  }

  // Opened from a click, so the stored session is there to read.
  const canReadReceipts = userMayUsePermission(getStoredUser()?.permissions ?? [], PERMISSIONS.receipts.read);

  return (
    <Modal
      open={open}
      size="xl"
      title={t("modals.walletLedger.title")}
      description={t("modals.walletLedger.description", { label: account.label })}
      onClose={onClose}
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t("common.close")}
        </button>
      }
    >
      <LedgerTransactionList
        transactions={transactions}
        loading={loading}
        error={error}
        receiptSource={canReadReceipts ? "backOffice" : undefined}
      />
    </Modal>
  );
}
