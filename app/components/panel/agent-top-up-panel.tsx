"use client";

import { useT } from "@/app/components/misc/locale";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Modal } from "@/app/components/modal/modal";
import { printReceipt } from "@/app/components/misc/receipt-view";
import { parseMyCommissionReport } from "@/lib/agent-commissions";
import { parseReceiptDocument, receiptReprintPath, type ReceiptDocument } from "@/lib/agent-receipts";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { DEFAULT_CURRENCY } from "@/lib/default-currency";
import { periodRange, rangeQuery } from "@/lib/periods";

type FloatWallet = {
  id: number;
  balance: string | number;
  currency: string;
};

type TopUpTarget = {
  kind: "rider" | "owner";
  name: string;
  walletId: number;
  currency: string;
  /** Last 3 digits of the holder's phone; null when they have none. */
  phoneHint: string | null;
};

type AgentTopUpResponse = {
  transaction: { externalReference?: string | null };
  /** The receipt as issued (the original print); `null` when none was issued. */
  receipt: ({ receiptNumber: string } & Record<string, unknown>) | null;
  /** Paid into the agent's float with the top-up; `null` when none was due. */
  commission?: { amount: string | number; rateBps: number; currency: string } | null;
};

type MonthCommission = {
  amount: number;
  currency: string;
  rateBps: number;
};

type AgentTopUpPanelProps = {
  /** "My commissions" page, linked from the monthly commission line. */
  commissionsHref?: string;
};

function money(value: string | number): string {
  const amount = Number(value);
  if (Number.isNaN(amount)) {
    return String(value);
  }
  return amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** One-line summary, used in the list of matches to pick from. */
function describeTarget(target: TopUpTarget): string {
  return [
    target.kind === "rider" ? "Rider" : "Owner",
    target.name,
    target.phoneHint ? `phone …${target.phoneHint}` : null,
    target.currency,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function AgentTopUpPanel({ commissionsHref }: AgentTopUpPanelProps) {
  const t = useT();
  const [wallet, setWallet] = useState<FloatWallet | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lookup, setLookup] = useState("");
  const [target, setTarget] = useState<TopUpTarget | null>(null);
  /** Matches from the last lookup; `null` before any lookup. */
  const [matches, setMatches] = useState<TopUpTarget[] | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /** The last completed top-up; shown in a modal until dismissed. */
  const [result, setResult] = useState<{
    name: string;
    amount: string;
    reference: string | null;
    commission: string | null;
  } | null>(null);
  const [monthCommission, setMonthCommission] = useState<MonthCommission | null>(null);
  const [commissionReload, setCommissionReload] = useState(0);
  /** Receipt of the top-up just applied; `printed` once the original has gone to the printer. */
  const [lastReceipt, setLastReceipt] = useState<{ document: ReceiptDocument; printed: boolean } | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  const loadFloat = useCallback(async () => {
    const response = await authFetch("/wallets");
    if (!response.ok) {
      throw new Error(await userMessageFromResponse("load", response));
    }
    const wallets = (await response.json()) as FloatWallet[];
    setWallet(wallets[0] ?? null);
  }, []);

  useEffect(() => {
    let active = true;
    loadFloat()
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        setLoadError(error instanceof Error ? error.message : userMessageForNetwork("load"));
      });
    return () => {
      active = false;
    };
  }, [loadFloat]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await authFetch(`/agents/me/commissions${rangeQuery(periodRange("month"))}`);
        if (!response.ok) {
          return;
        }
        const report = parseMyCommissionReport(await response.json());
        if (active) {
          setMonthCommission({ amount: report.totals.commission, currency: report.currency, rateBps: report.rateBps });
        }
      } catch {
        // The monthly line is a convenience: leave it out when it cannot load.
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [commissionReload]);

  const runLookup = async () => {
    const trimmed = lookup.trim();
    setFormError(null);
    setResult(null);
    setLastReceipt(null);
    setPrintError(null);
    setTarget(null);
    setMatches(null);
    if (trimmed.length < 2) {
      setFormError("Enter a phone number or name (at least 2 characters).");
      return;
    }
    setLookingUp(true);
    try {
      const response = await authFetch(`/agents/top-up-targets?q=${encodeURIComponent(trimmed)}`);
      if (!response.ok) {
        setFormError(await userMessageFromResponse("load", response));
        return;
      }
      const found = (await response.json()) as TopUpTarget[];
      setMatches(found);
      setTarget(found.length === 1 ? found[0] : null);
    } catch {
      setFormError(userMessageForNetwork("load"));
    } finally {
      setLookingUp(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setResult(null);
    setLastReceipt(null);
    setPrintError(null);
    if (!target) {
      setFormError("Look up a rider or owner before applying the top-up.");
      return;
    }
    if (wallet && target.currency !== wallet.currency) {
      setFormError(
        `Currency mismatch: your float is ${wallet.currency} but this wallet is ${target.currency}.`,
      );
      return;
    }
    const parsed = Number(amount.trim());
    if (amount.trim() === "" || Number.isNaN(parsed) || parsed <= 0) {
      setFormError("Enter an amount greater than zero.");
      return;
    }
    setSaving(true);
    try {
      const trimmedNote = note.trim();
      const response = await authFetch("/agents/top-ups", {
        method: "POST",
        body: JSON.stringify({
          walletId: target.walletId,
          amount: parsed,
          ...(trimmedNote ? { note: trimmedNote } : {}),
        }),
      });
      if (!response.ok) {
        setFormError(await userMessageFromResponse("create", response));
        return;
      }
      const created = (await response.json()) as AgentTopUpResponse;
      const reference =
        created.receipt?.receiptNumber ?? created.transaction.externalReference ?? null;
      const commission = created.commission && Number(created.commission.amount) > 0 ? created.commission : null;
      setResult({
        name: target.name,
        amount: `${money(parsed)} ${target.currency}`,
        reference,
        commission: commission ? `${money(commission.amount)} ${commission.currency}` : null,
      });
      setLastReceipt(created.receipt ? { document: parseReceiptDocument(created.receipt), printed: false } : null);
      setCommissionReload((value) => value + 1);
      setAmount("");
      setNote("");
      setLookup("");
      setTarget(null);
      setMatches(null);
      await loadFloat();
    } catch {
      setFormError(userMessageForNetwork("create"));
    } finally {
      setSaving(false);
    }
  };

  /** The first print is the original receipt; any later one goes through the counted reprint. */
  const printLastReceipt = async () => {
    if (!lastReceipt) {
      return;
    }
    setPrintError(null);
    if (!lastReceipt.printed) {
      printReceipt(lastReceipt.document);
      setLastReceipt({ ...lastReceipt, printed: true });
      return;
    }
    setPrinting(true);
    try {
      const response = await authFetch(receiptReprintPath(lastReceipt.document.receiptNumber));
      if (!response.ok) {
        setPrintError(await userMessageFromResponse("load", response));
        return;
      }
      printReceipt(parseReceiptDocument(await response.json()));
    } catch {
      setPrintError(userMessageForNetwork("load"));
    } finally {
      setPrinting(false);
    }
  };

  const closeResult = () => {
    setResult(null);
    setLastReceipt(null);
    setPrintError(null);
  };

  return (
    <article className="card panel agent-top-up">
      <div className="panel-head">
        <div>
          <h2>Top up a wallet</h2>
          <p className="sub">
            Float balance:{" "}
            <strong>
              {wallet ? `${money(wallet.balance)} ${wallet.currency}` : loadError ? "—" : "…"}
            </strong>
          </p>
          {monthCommission && (monthCommission.rateBps > 0 || monthCommission.amount > 0) ? (
            <p className="sub">
              {t("commissions.topUp.month", {
                amount: `${money(monthCommission.amount)} ${monthCommission.currency}`,
              })}
              {commissionsHref ? (
                <>
                  {" · "}
                  <Link href={commissionsHref}>{t("commissions.topUp.viewAll")}</Link>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
      {loadError ? <p className="login-error">{loadError}</p> : null}
      <form className="form" onSubmit={submit}>
        {formError ? (
          <div className="login-error" role="alert">
            {formError}
          </div>
        ) : null}

        <label className="field">
          <span>Phone or name</span>
          <input
            type="text"
            value={lookup}
            disabled={saving || lookingUp}
            onChange={(event) => {
              setLookup(event.target.value);
              setTarget(null);
              setMatches(null);
            }}
            placeholder="Phone or rider / owner name"
            aria-label="Rider or owner phone or name"
          />
        </label>
        <button type="button" className="btn" onClick={runLookup} disabled={saving || lookingUp}>
          {lookingUp ? "Looking up…" : "Find wallet"}
        </button>
        {matches && matches.length === 0 ? <p>No rider or owner matches that phone or name.</p> : null}
        {matches && matches.length > 1 ? (
          <fieldset className="field">
            <legend>
              {matches.length} matches{matches.length >= 20 ? " (showing the first 20, refine your search)" : ""}: pick
              one
            </legend>
            {matches.map((match) => (
              <label key={match.walletId}>
                <input
                  type="radio"
                  name="top-up-target"
                  checked={target?.walletId === match.walletId}
                  disabled={saving}
                  onChange={() => setTarget(match)}
                />{" "}
                {describeTarget(match)}
              </label>
            ))}
          </fieldset>
        ) : null}
        {target ? (
          <div className="top-up-target" role="status" aria-live="polite">
            <span className="top-up-target-avatar" aria-hidden="true">
              {target.name.trim().slice(0, 1).toUpperCase() || "?"}
            </span>
            <div className="top-up-target-body">
              <strong>{target.name}</strong>
              <span className="top-up-target-meta">
                <span className="badge">{target.kind === "rider" ? "Rider" : "Owner"}</span>
                {target.phoneHint ? <span>phone …{target.phoneHint}</span> : null}
                <span>{target.currency}</span>
              </span>
              {wallet && target.currency !== wallet.currency ? (
                <span className="login-error">Does not match your float currency ({wallet.currency})</span>
              ) : null}
            </div>
          </div>
        ) : null}

        <label className="field">
          <span>
            Amount (
            {target && wallet && target.currency === wallet.currency
              ? wallet.currency
              : (wallet?.currency ?? target?.currency ?? DEFAULT_CURRENCY)}
            )
          </span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            disabled={saving}
            onChange={(event) => setAmount(event.target.value)}
            aria-label="Top-up amount"
          />
        </label>
        <label className="field">
          <span>Notes (optional)</span>
          <input
            type="text"
            value={note}
            disabled={saving}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Internal note for the ledger"
            aria-label="Top-up notes"
          />
        </label>
        <button type="submit" className="btn primary" disabled={saving || !wallet}>
          {saving ? "Saving…" : "Apply top-up"}
        </button>
      </form>

      <Modal
        open={result !== null}
        title="Top-up complete"
        size="sm"
        error={printError}
        onClose={closeResult}
        footer={
          <>
            <button type="button" className="btn" onClick={closeResult}>
              {t("common.close")}
            </button>
            {lastReceipt ? (
              <button
                type="button"
                className="btn primary"
                onClick={() => void printLastReceipt()}
                disabled={printing}
              >
                {printing ? t("receipts.printing") : t("receipts.printReceipt")}
              </button>
            ) : null}
          </>
        }
      >
        {result ? (
          <>
            <dl className="top-up-result">
              <div>
                <dt>Wallet</dt>
                <dd>{result.name}</dd>
              </div>
              <div>
                <dt>Amount</dt>
                <dd>{result.amount}</dd>
              </div>
              {result.reference ? (
                <div>
                  <dt>Reference</dt>
                  <dd>{result.reference}</dd>
                </div>
              ) : null}
              {result.commission ? (
                <div>
                  <dt>Your commission</dt>
                  <dd>+{result.commission}</dd>
                </div>
              ) : null}
            </dl>
            {lastReceipt ? (
              <p className="sub receipt-hint">
                {t("receipts.paperHint")}
                {lastReceipt.printed ? ` ${t("receipts.printCounts")}` : ""}
              </p>
            ) : null}
          </>
        ) : null}
      </Modal>
    </article>
  );
}
