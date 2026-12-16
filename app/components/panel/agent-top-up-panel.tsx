"use client";

import { useT } from "@/app/components/misc/locale";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { parseMyCommissionReport } from "@/lib/agent-commissions";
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
  receipt: { receiptNumber: string } | null;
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
  const [notice, setNotice] = useState<string | null>(null);
  const [monthCommission, setMonthCommission] = useState<MonthCommission | null>(null);
  const [commissionReload, setCommissionReload] = useState(0);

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
    setNotice(null);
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
    setNotice(null);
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
      setNotice(
        [
          `Topped up ${target.name}`,
          reference,
          commission
            ? t("commissions.topUp.notice", { amount: `${money(commission.amount)} ${commission.currency}` })
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
      );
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
            {" · "}
            Look up a rider or owner by phone or name, then move float.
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
        {notice ? <p>{notice}</p> : null}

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
          <p>
            Selected: {describeTarget(target)}
            {wallet && target.currency !== wallet.currency ? (
              <span className="login-error"> — does not match your float currency ({wallet.currency})</span>
            ) : null}
          </p>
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
    </article>
  );
}
