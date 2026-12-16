"use client";

import { useLocale, useT } from "@/app/components/misc/locale";

import { FormEvent, useEffect, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { translateEnumLabel } from "@/lib/i18n/translate";
import type { WalletTopUpTargetRow } from "@/lib/wallet-row-helpers";
import { Modal } from "./modal";

export type WalletTopUpTarget = WalletTopUpTargetRow;

type CompanyAccountOption = {
  id: number;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
  currency: string;
  /** Numeric column: may arrive as a string. */
  balance: number | string | null;
};

function formatAccountBalance(account: CompanyAccountOption, locale: string): string {
  const balance = Number(account.balance ?? 0);
  const amount = Number.isFinite(balance)
    ? balance.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "—";
  return `${amount} ${account.currency}`;
}

type FundingMethod = "bank_transfer" | "mobile_money" | "cash";

type WalletTopUpModalProps = {
  open: boolean;
  wallet: WalletTopUpTarget | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

function parseAmount(raw: string): number | null {
  const n = Number(raw.trim());
  if (raw.trim() === "" || Number.isNaN(n) || n <= 0) {
    return null;
  }
  return n;
}

export function WalletTopUpModal({ open, wallet, onClose, onSaved, onError }: WalletTopUpModalProps) {
  const t = useT();
  const { locale } = useLocale();
  const [amount, setAmount] = useState("");
  const [companyAccountId, setCompanyAccountId] = useState("");
  const [fundingMethod, setFundingMethod] = useState<FundingMethod>("bank_transfer");
  const [externalReference, setExternalReference] = useState("");
  const [payerPhone, setPayerPhone] = useState("");
  const [description, setDescription] = useState("");
  const [companyAccounts, setCompanyAccounts] = useState<CompanyAccountOption[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && wallet) {
      setAmount("");
      setCompanyAccountId("");
      setFundingMethod("bank_transfer");
      setExternalReference("");
      setPayerPhone("");
      setDescription("");
      setError(null);
    }
  }, [open, wallet]);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    setAccountsLoading(true);

    void (async () => {
      try {
        const response = await authFetch("/company-accounts");
        if (!response.ok || cancelled) {
          return;
        }
        const data = (await response.json()) as CompanyAccountOption[];
        if (!cancelled) {
          setCompanyAccounts(data);
          if (data.length === 1) {
            setCompanyAccountId(String(data[0].id));
          }
        }
      } catch {
        if (!cancelled) {
          setCompanyAccounts([]);
        }
      } finally {
        if (!cancelled) {
          setAccountsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!wallet) {
    return null;
  }

  const formId = "wallet-top-up-form";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const add = parseAmount(amount);
    if (add === null) {
      setError(t("modals.walletTopUp.errorAmount"));
      return;
    }

    const accountId = Number(companyAccountId);
    if (!companyAccountId || Number.isNaN(accountId) || accountId < 1) {
      setError(t("modals.walletTopUp.errorCompany"));
      return;
    }

    const paymentRef = externalReference.trim();
    if (paymentRef.length < 2) {
      setError(fundingMethod === "cash" ? t("modals.walletTopUp.errorReceipt") : t("modals.walletTopUp.errorReference"));
      return;
    }

    const numberUsed = payerPhone.trim();
    if (fundingMethod === "mobile_money" && numberUsed.length < 6) {
      setError(t("modals.walletTopUp.errorPhone"));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await authFetch(`/wallets/${wallet.id}/float-credit`, {
        method: "POST",
        body: JSON.stringify({
          amount: add,
          companyAccountId: accountId,
          fundingMethod,
          externalReference: paymentRef,
          ...(fundingMethod === "mobile_money" ? { payerPhone: numberUsed } : {}),
          description: description.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const message = await userMessageFromResponse("create", response, locale);
        setError(message);
        onError?.(message);
        return;
      }

      onSaved?.();
      onClose();
    } catch {
      const message = userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      error={error}
      title={t("modals.walletTopUp.title")}
      description={t("modals.walletTopUp.description", {
        owner: wallet.ownerLabel,
        balance: wallet.currentBalance.toLocaleString(locale),
        currency: wallet.currency,
      })}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button type="submit" form={formId} className="btn primary" disabled={saving}>
            {saving ? t("common.saving") : t("common.applyTopUp")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        <label className="field">
          <span>{t("modals.walletTopUp.companyAccount")}</span>
          <select
            value={companyAccountId}
            disabled={saving || accountsLoading || companyAccounts.length === 0}
            onChange={(event) => setCompanyAccountId(event.target.value)}
          >
            <option value="">{accountsLoading ? t("common.loading") : t("modals.walletTopUp.selectAccount")}</option>
            {companyAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {t("modals.walletTopUp.accountOption", {
                  name: account.accountNumber ? `${account.name} · ${account.accountNumber}` : account.name,
                  balance: formatAccountBalance(account, locale),
                })}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>{t("modals.walletTopUp.method")}</span>
          <select
            value={fundingMethod}
            disabled={saving}
            onChange={(event) => setFundingMethod(event.target.value as FundingMethod)}
          >
            {(["bank_transfer", "mobile_money", "cash"] as const).map((method) => (
              <option key={method} value={method}>
                {translateEnumLabel(locale, method)}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>{fundingMethod === "cash" ? t("modals.walletTopUp.receiptNumber") : t("modals.walletTopUp.paymentReference")}</span>
          <input
            type="text"
            value={externalReference}
            disabled={saving}
            required
            maxLength={120}
            onChange={(event) => setExternalReference(event.target.value)}
            placeholder={fundingMethod === "cash" ? t("modals.walletTopUp.placeholderReceipt") : t("modals.walletTopUp.placeholderBank")}
          />
        </label>

        {fundingMethod === "mobile_money" ? (
          <label className="field">
            <span>{t("modals.walletTopUp.numberUsed")}</span>
            <input
              type="text"
              value={payerPhone}
              disabled={saving}
              onChange={(event) => setPayerPhone(event.target.value)}
              placeholder={t("modals.walletTopUp.placeholderPhone")}
            />
          </label>
        ) : null}

        <label className="field">
          <span>{t("modals.walletTopUp.amountCurrency", { currency: wallet.currency })}</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            disabled={saving}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={t("modals.walletTopUp.placeholderAmount")}
          />
        </label>

        <label className="field">
          <span>{t("modals.walletTopUp.notes")}</span>
          <input
            type="text"
            value={description}
            disabled={saving}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t("modals.walletTopUp.placeholderNotes")}
          />
        </label>
      </form>
    </Modal>
  );
}
