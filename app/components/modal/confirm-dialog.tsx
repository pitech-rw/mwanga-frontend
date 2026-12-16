"use client";

import { useCallback, useState, type ReactNode } from "react";

import { useT } from "../misc/locale";
import { Modal } from "./modal";

export type ConfirmOptions = {
  title: string;
  message: string;
  /** A specific verb ("Unlink rider"), not "OK". */
  confirmLabel: string;
  /** Irreversible or destructive: the confirm button is red. */
  danger?: boolean;
};

type ConfirmDialogProps = ConfirmOptions & {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Small confirmation step; use instead of window.confirm so it matches the app and is translated. */
export function ConfirmDialog({ open, title, message, confirmLabel, danger = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const t = useT();
  return (
    <Modal
      open={open}
      size="sm"
      title={title}
      onClose={onCancel}
      footer={
        <>
          {/* Destructive: start on Cancel so Enter does not confirm by accident. */}
          <button type="button" className="btn" onClick={onCancel} data-autofocus={danger ? true : undefined}>
            {t("common.cancel")}
          </button>
          <button type="button" className={danger ? "btn btn-danger" : "btn primary"} onClick={onConfirm} data-autofocus={danger ? undefined : true}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}

/**
 * Promise-based confirm: `if (!(await confirm({...}))) return;` — render `confirmElement` once in the component.
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  const settle = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const confirmElement = (
    <ConfirmDialog
      open={pending != null}
      title={pending?.title ?? ""}
      message={pending?.message ?? ""}
      confirmLabel={pending?.confirmLabel ?? ""}
      danger={pending?.danger}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );

  return [confirm, confirmElement];
}
