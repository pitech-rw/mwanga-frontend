"use client";

import { useT } from "@/app/components/misc/locale";

import { FormEvent, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { DEFAULT_CURRENCY } from "@/lib/default-currency";
import { Modal } from "./modal";

export type ReverseSwapTarget = {
  id: number;
  fee: unknown;
};

type ReverseSwapModalProps = {
  open: boolean;
  target: ReverseSwapTarget | null;
  onClose: () => void;
  onReversed?: () => void;
  onError?: (message: string) => void;
};

/**
 * Refunds a completed swap's captured fee (`POST /swaps/:id/refund`). Battery custody is unchanged.
 * Render with `key={target?.id}` so the reason and error reset for each swap.
 */
export function ReverseSwapModal({ open, target, onClose, onReversed, onError }: ReverseSwapModalProps) {
  const t = useT();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (target === null) {
    return null;
  }

  const formId = "reverse-swap-form";
  const fee =
    target.fee != null && target.fee !== ""
      ? `${Number(target.fee).toLocaleString()} ${DEFAULT_CURRENCY}`
      : "—";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const trimmed = reason.trim();
      const response = await authFetch(`/swaps/${target.id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trimmed ? { reason: trimmed } : {}),
      });

      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
        return;
      }

      onReversed?.();
      onClose();
    } catch {
      const message = userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      variant="panel"
      title={t("modals.reverseSwap.title", { id: String(target.id) })}
      description={t("modals.reverseSwap.description", { fee })}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={submitting}>
            {t("common.cancel")}
          </button>
          <button type="submit" form={formId} className="btn primary btn-danger" disabled={submitting}>
            {submitting ? t("modals.reverseSwap.submitting") : t("modals.reverseSwap.submit")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        {error ? (
          <div className="login-error" role="alert">
            {error}
          </div>
        ) : null}

        <label className="field">
          <span>{t("modals.reverseSwap.reason")}</span>
          <textarea
            rows={3}
            value={reason}
            disabled={submitting}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
      </form>
    </Modal>
  );
}
