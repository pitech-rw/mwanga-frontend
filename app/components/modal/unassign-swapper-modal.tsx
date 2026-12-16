"use client";

import { FormEvent, useEffect, useState } from "react";
import { useT } from "@/app/components/misc/locale";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { Modal } from "./modal";

export type UnassignSwapperTarget = {
  id: number;
  /** Swapper's display name. */
  name: string;
  /** Station's display name. */
  station: string;
};

type UnassignSwapperModalProps = {
  target: UnassignSwapperTarget | null;
  onClose: () => void;
  onUnassigned?: () => void;
  onError?: (message: string) => void;
};

/** Confirms removing a swapper from their station (`PATCH /users/:id { stationId: null }`). */
export function UnassignSwapperModal({ target, onClose, onUnassigned, onError }: UnassignSwapperModalProps) {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      queueMicrotask(() => setError(null));
    }
  }, [target]);

  if (!target) {
    return null;
  }

  const formId = `unassign-swapper-${target.id}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await authFetch(`/users/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ stationId: null }),
      });
      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
        return;
      }
      onUnassigned?.();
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
      open
      size="sm"
      error={error}
      title={t("swappers.unassignModal.title")}
      description={t("swappers.confirmUnassign", { name: target.name, station: target.station })}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button type="submit" form={formId} className="btn btn-danger" disabled={saving}>
            {saving ? t("swappers.unassignModal.saving") : t("swappers.action.unassign")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        <p className="sub">{t("swappers.unassignModal.hint")}</p>
      </form>
    </Modal>
  );
}
