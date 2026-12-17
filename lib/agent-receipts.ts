import { parseMyCommissionReport, type MyCommissionRow } from "./agent-commissions";

/** Who is reading: the agent who issued the receipt, or back office (`receipts:read`). */
export type ReceiptSource = "agent" | "backOffice";

/** The printed part of an agent top-up receipt; see `server/src/receipts/top-up-receipt.types.ts`. */
export type ReceiptDocument = {
  receiptNumber: string;
  issuedAt: string;
  reprint: boolean;
  /** One printed line each, already laid out for the 58mm paper. */
  textLines: string[];
  /** Characters per line on the paper. */
  columns: number;
};

/** One row on `GET /receipts?agentId=`; same shape as the agent's own commission rows. */
export type AgentReceiptRow = MyCommissionRow;

export type AgentReceiptList = { rows: AgentReceiptRow[]; truncated: boolean };

/** Read-only view (never counted as a reprint). */
export function receiptViewPath(source: ReceiptSource, receiptNumber: string): string {
  const number = encodeURIComponent(receiptNumber);
  return source === "agent" ? `/agents/me/receipts/${number}` : `/receipts/${number}`;
}

/** The agent's reprint: the server counts every call. */
export function receiptReprintPath(receiptNumber: string): string {
  return `/agents/receipts/${encodeURIComponent(receiptNumber)}`;
}

export function parseReceiptDocument(data: unknown): ReceiptDocument {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const layout = record.layout && typeof record.layout === "object" ? (record.layout as Record<string, unknown>) : {};
  const columns = Number(layout.columns);
  return {
    receiptNumber: typeof record.receiptNumber === "string" ? record.receiptNumber : "",
    issuedAt: typeof record.issuedAt === "string" ? record.issuedAt : "",
    reprint: record.reprint === true,
    textLines: Array.isArray(record.textLines) ? record.textLines.map((line) => String(line)) : [],
    columns: Number.isFinite(columns) && columns > 0 ? columns : 32,
  };
}

export function parseAgentReceiptList(data: unknown): AgentReceiptList {
  // Same row shape and parsing as the agent's commission report.
  const { rows, truncated } = parseMyCommissionReport(data);
  return { rows, truncated };
}
