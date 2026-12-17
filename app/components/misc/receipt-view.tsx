"use client";

import { useEffect, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import {
  parseReceiptDocument,
  receiptReprintPath,
  receiptViewPath,
  type ReceiptDocument,
  type ReceiptSource,
} from "@/lib/agent-receipts";
import { useT } from "./locale";

type ReceiptViewProps = {
  receiptNumber: string;
  source: ReceiptSource;
};

type Loaded = {
  receiptNumber: string;
  receipt: ReceiptDocument | null;
  error: string | null;
};

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Prints only the receipt, laid out for 58mm paper, through a hidden frame. */
export function printReceipt(receipt: ReceiptDocument): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(
    `<!DOCTYPE html><html><head><title>${escapeHtml(receipt.receiptNumber)}</title><style>` +
      "@page{size:58mm auto;margin:2mm}" +
      "body{margin:0}" +
      `pre{margin:0;font:11px/1.3 ui-monospace,Menlo,Consolas,monospace;white-space:pre;width:${receipt.columns}ch}` +
      `</style></head><body><pre>${escapeHtml(receipt.textLines.join("\n"))}</pre></body></html>`,
  );
  doc.close();
  win.addEventListener("afterprint", () => frame.remove(), { once: true });
  win.focus();
  win.print();
}

/**
 * An agent top-up receipt as printed. Viewing is never counted as a reprint. Print from the agent
 * goes through the reprint endpoint, so the duplicate is counted; back office prints what it sees.
 */
export function ReceiptView({ receiptNumber, source }: ReceiptViewProps) {
  const t = useT();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      let result: Omit<Loaded, "receiptNumber">;
      try {
        const response = await authFetch(receiptViewPath(source, receiptNumber));
        result = response.ok
          ? { receipt: parseReceiptDocument(await response.json()), error: null }
          : { receipt: null, error: await userMessageFromResponse("load", response) };
      } catch {
        result = { receipt: null, error: userMessageForNetwork("load") };
      }
      if (active) {
        setLoaded({ receiptNumber, ...result });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [receiptNumber, source]);

  const current = loaded?.receiptNumber === receiptNumber ? loaded : null;
  const receipt = current?.receipt ?? null;

  const print = async () => {
    if (!receipt) {
      return;
    }
    setPrintError(null);
    if (source === "backOffice") {
      printReceipt(receipt);
      return;
    }
    setPrinting(true);
    try {
      const response = await authFetch(receiptReprintPath(receiptNumber));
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

  if (current == null) {
    return <p className="sub">{t("receipts.loading")}</p>;
  }
  if (current.error || !receipt) {
    return (
      <div className="alert alert--danger" role="alert">
        {current.error ?? t("receipts.unavailable")}
      </div>
    );
  }

  return (
    <div className="receipt-view">
      <pre className="receipt-paper" style={{ width: `${receipt.columns}ch` }} aria-label={t("receipts.title")}>
        {receipt.textLines.join("\n")}
      </pre>
      {printError ? (
        <div className="alert alert--danger" role="alert">
          {printError}
        </div>
      ) : null}
      <div className="receipt-actions">
        <button type="button" className="btn" onClick={() => void print()} disabled={printing}>
          {printing ? t("receipts.printing") : t("receipts.print")}
        </button>
        {source === "agent" ? <span className="sub">{t("receipts.printCounts")}</span> : null}
      </div>
      <p className="sub receipt-hint">{t("receipts.paperHint")}</p>
    </div>
  );
}
