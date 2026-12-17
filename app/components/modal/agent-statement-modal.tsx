"use client";

import { useEffect, useState, type ReactNode } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch, getStoredUser } from "@/lib/auth";
import { formatCommissionMoney, parseAgentStatement, type AgentStatement } from "@/lib/agent-commissions";
import { parseAgentReceiptList, type AgentReceiptList } from "@/lib/agent-receipts";
import { translateEnum } from "@/lib/i18n/translate";
import { PERMISSIONS } from "@/lib/permission-strings";
import { userMayUsePermission } from "@/lib/table-row-actions";
import { periodRange, rangeQuery } from "@/lib/periods";
import { Badge } from "../badge/badge";
import { useLocale } from "../misc/locale";
import { periodPresetLabel, type PeriodPreset } from "../misc/period-presets";
import { ReceiptView } from "../misc/receipt-view";
import { SlideOverDrawer } from "../misc/slide-over-drawer";
import { DetailPanel, formatLocalDateTime } from "./detail-parts";

export type StatementAgent = { id: number; name: string; status: string };

type AgentStatementModalProps = {
  /** `null` = closed. */
  agent: StatementAgent | null;
  preset: PeriodPreset;
  onClose: () => void;
  onForbidden?: () => void;
};

type Loaded = {
  agentId: number;
  preset: PeriodPreset;
  statement: AgentStatement | null;
  error: string | null;
};

type LoadedReceipts = {
  agentId: number;
  preset: PeriodPreset;
  list: AgentReceiptList | null;
  error: string | null;
};

/** The open receipt, tagged with its agent so it never shows under another agent's statement. */
type OpenReceipt = { agentId: number; receiptNumber: string };

/**
 * One agent's float statement for a period: what they bought, paid out and earned, and whether the
 * receipts agree with the ledger. Read-only, so it opens as a side drawer over the list.
 */
export function AgentStatementModal({ agent, preset, onClose, onForbidden }: AgentStatementModalProps) {
  const { t, locale } = useLocale();
  const agentId = agent?.id ?? null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadedReceipts, setLoadedReceipts] = useState<LoadedReceipts | null>(null);
  const [openReceipt, setOpenReceipt] = useState<OpenReceipt | null>(null);
  // The drawer opens from a click, so the stored session is there to read.
  const canReadReceipts =
    agentId != null && userMayUsePermission(getStoredUser()?.permissions ?? [], PERMISSIONS.receipts.read);

  useEffect(() => {
    if (agentId == null) {
      return;
    }
    let active = true;
    const load = async () => {
      try {
        const response = await authFetch(`/reconciliation/agents/${agentId}/statement${rangeQuery(periodRange(preset))}`);
        if (response.status === 401 || response.status === 403) {
          if (active) {
            onForbidden?.();
          }
          return;
        }
        const result = response.ok
          ? { statement: parseAgentStatement(await response.json()), error: null }
          : { statement: null, error: await userMessageFromResponse("load", response) };
        if (active) {
          setLoaded({ agentId, preset, ...result });
        }
      } catch {
        if (active) {
          setLoaded({ agentId, preset, statement: null, error: userMessageForNetwork("load") });
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [agentId, preset, onForbidden]);

  useEffect(() => {
    if (agentId == null || !canReadReceipts) {
      return;
    }
    let active = true;
    const load = async () => {
      let result: Pick<LoadedReceipts, "list" | "error">;
      try {
        const response = await authFetch(`/receipts${rangeQuery(periodRange(preset), { agentId: String(agentId) })}`);
        result = response.ok
          ? { list: parseAgentReceiptList(await response.json()), error: null }
          : { list: null, error: await userMessageFromResponse("load", response) };
      } catch {
        result = { list: null, error: userMessageForNetwork("load") };
      }
      if (active) {
        setLoadedReceipts({ agentId, preset, ...result });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [agentId, preset, canReadReceipts]);

  const receipts =
    loadedReceipts && loadedReceipts.agentId === agentId && loadedReceipts.preset === preset ? loadedReceipts : null;
  const receiptNumber = openReceipt && openReceipt.agentId === agentId ? openReceipt.receiptNumber : null;

  const current = loaded && loaded.agentId === agentId && loaded.preset === preset ? loaded : null;
  const statement = current?.statement ?? null;
  const money = (amount: number) => formatCommissionMoney(amount, locale, statement?.currency);
  const check = (ok: boolean): ReactNode => (
    <span className={`badge ${ok ? "charge" : "danger"}`}>
      {ok ? t("commissions.statement.match") : t("commissions.statement.mismatch")}
    </span>
  );

  return (
    <SlideOverDrawer
      open={agent !== null}
      title={t("commissions.statement.title", { name: agent?.name ?? "" })}
      description={periodPresetLabel(preset, t)}
      headerExtra={agent?.status ? <Badge status={agent.status} /> : null}
      onClose={onClose}
      footer={
        <>
          {receiptNumber ? (
            <button type="button" className="btn" onClick={() => setOpenReceipt(null)}>
              {t("receipts.back")}
            </button>
          ) : null}
          <button type="button" className="btn" onClick={onClose}>
            {t("common.close")}
          </button>
        </>
      }
    >
      {receiptNumber ? (
        <div className="record-detail record-detail-panel">
          <p className="record-detail-fields-label">{t("receipts.titleNumber", { number: receiptNumber })}</p>
          <ReceiptView key={receiptNumber} receiptNumber={receiptNumber} source="backOffice" />
        </div>
      ) : current == null ? (
        <p className="sub">{t("commissions.statement.loading")}</p>
      ) : current.error ? (
        <div className="alert alert--danger" role="alert">
          {current.error}
        </div>
      ) : statement ? (
        <div className="record-detail record-detail-panel">
          <DetailPanel
            title={t("commissions.statement.float")}
            rows={[
              [t("commissions.statement.floatBought"), money(statement.floatBought)],
              [t("commissions.statement.cashCollected"), money(statement.cashCollectedLedger)],
              [t("commissions.statement.commissionEarned"), money(statement.commissionEarnedLedger)],
              [t("commissions.statement.other"), money(statement.otherMovements)],
              [t("commissions.statement.floatOnHand"), money(statement.floatOnHand)],
            ]}
          />
          <DetailPanel
            title={t("commissions.statement.receipts")}
            rows={[
              [t("commissions.statement.receiptCount"), statement.receiptCount.toLocaleString(locale)],
              [t("commissions.statement.cashOnReceipts"), money(statement.cashCollectedReceipts)],
              [t("commissions.statement.walletCredit"), money(statement.walletCreditIssued)],
              [t("commissions.statement.promo"), money(statement.promoAbsorbedByCompany)],
              [t("commissions.statement.commissionOnReceipts"), money(statement.commissionOnReceipts)],
            ]}
          />
          <DetailPanel
            title={t("commissions.statement.checks")}
            rows={[
              [t("commissions.statement.receiptsMatch"), check(statement.receiptsMatchLedger)],
              [t("commissions.statement.commissionMatch"), check(statement.commissionMatchesLedger)],
              [
                t("commissions.statement.reconciled"),
                statement.reconciled == null ? t("commissions.statement.allTimeOnly") : check(statement.reconciled),
              ],
            ]}
          />
          {canReadReceipts ? (
            <section aria-label={t("commissions.statement.topUps")}>
              <p className="record-detail-fields-label">{t("commissions.statement.topUps")}</p>
              {receipts == null ? (
                <p className="sub">{t("receipts.loading")}</p>
              ) : receipts.error ? (
                <div className="alert alert--danger" role="alert">
                  {receipts.error}
                </div>
              ) : receipts.list && receipts.list.rows.length > 0 ? (
                <>
                  <div className="table-wrap">
                    <table className="data">
                      <thead>
                        <tr>
                          <th>{t("commissions.col.receipt")}</th>
                          <th>{t("commissions.col.date")}</th>
                          <th>{t("commissions.col.customer")}</th>
                          <th className="right">{t("commissions.col.cashCollected")}</th>
                          <th className="right">{t("commissions.col.commission")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {receipts.list.rows.map((row) => (
                          <tr key={row.receiptNumber}>
                            <td>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => agentId != null && setOpenReceipt({ agentId, receiptNumber: row.receiptNumber })}
                              >
                                {row.receiptNumber}
                              </button>
                            </td>
                            <td>{formatLocalDateTime(row.createdAt, locale)}</td>
                            <td>
                              {row.customerName || "—"} ({translateEnum(locale, row.customerKind)})
                            </td>
                            <td className="right">{money(row.cashCollected)}</td>
                            <td className="right">{money(row.commission)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {receipts.list.truncated ? (
                    <p className="sub">{t("commissions.statement.topUpsTruncated", { count: receipts.list.rows.length })}</p>
                  ) : null}
                </>
              ) : (
                <p className="sub">{t("commissions.mine.empty")}</p>
              )}
            </section>
          ) : null}
        </div>
      ) : null}
    </SlideOverDrawer>
  );
}
