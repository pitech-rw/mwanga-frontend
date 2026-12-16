"use client";

import { useLocale } from "../misc/locale";

import { FormEvent, useEffect, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import type { AgentWalletTopUpTarget } from "@/lib/wallet-row-helpers";
import { Modal } from "./modal";

type AgentWalletTopUpModalProps = {
  open: boolean;
  target: AgentWalletTopUpTarget | null;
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

export function AgentWalletTopUpModal({
  open,
  target,
  onClose,
  onSaved,
  onError,
}: AgentWalletTopUpModalProps) {
  const { t, locale } = useLocale();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agentFloatCurrency, setAgentFloatCurrency] = useState<string | null>(null);

  useEffect(() => {
    if (open && target) {
      setAmount("");
      setNote("");
      setError(null);
    }
  }, [open, target]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const response = await authFetch("/wallets");
        if (!response.ok || !active) {
          return;
        }
        const wallets = (await response.json()) as Array<{ currency?: string }>;
        if (active && wallets[0]?.currency) {
          setAgentFloatCurrency(wallets[0].currency);
        } else if (active) {
          setAgentFloatCurrency(null);
        }
      } catch {
        if (active) {
          setAgentFloatCurrency(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [open]);

  if (!target) {
    return null;
  }

  const formId = "agent-wallet-top-up-form";
  const kind = target.kind === "owner" ? t("modals.agentWalletTopUp.kindOwner") : t("modals.agentWalletTopUp.kindRider");
  const kindLabel = kind.charAt(0).toLocaleUpperCase(locale) + kind.slice(1);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const add = parseAmount(amount);
    if (add === null) {
      setError(t("modals.agentWalletTopUp.errorAmount"));
      return;
    }

    if (agentFloatCurrency && target.currency !== agentFloatCurrency) {
      setError(t("modals.agentWalletTopUp.errorCurrency", { float: agentFloatCurrency, wallet: target.currency }));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const trimmedNote = note.trim();
      const response = await authFetch("/agents/top-ups", {
        method: "POST",
        body: JSON.stringify({
          walletId: target.walletId,
          amount: add,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        }),
      });

      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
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
      title={t("modals.agentWalletTopUp.title")}
      description={t("modals.agentWalletTopUp.description", {
        kind,
        kindLabel,
        name: target.name,
        balance: target.currentBalance.toLocaleString(locale),
        currency: target.currency,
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
          <span>{t("modals.agentWalletTopUp.amountCurrency", { currency: target.currency })}</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            disabled={saving}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={t("modals.agentWalletTopUp.placeholderAmount")}
          />
        </label>

        <label className="field">
          <span>{t("modals.agentWalletTopUp.notes")}</span>
          <input
            type="text"
            value={note}
            disabled={saving}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("modals.agentWalletTopUp.placeholderNotes")}
          />
        </label>
      </form>
    </Modal>
  );
}
