"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { IconX } from "../icons/icon-set";
import { useT } from "../misc/locale";
import { useDialogLayer, useIsClient } from "./use-dialog-layer";

export type ModalSize = "sm" | "md" | "lg" | "xl";

type ModalProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  /**
   * Actions, right-aligned: secondary first (Cancel), primary last. Label buttons with a specific verb
   * ("Record payment"), never "OK" / "Done".
   */
  footer?: ReactNode;
  /** Left-aligned footer slot, for a destructive action that is not the main one (e.g. "Cancel sale"). */
  footerStart?: ReactNode;
  /** Next to the title, e.g. a status badge. */
  headerExtra?: ReactNode;
  /** Shown once, as an alert banner at the top of the body; scrolled into view when it changes. */
  error?: string | null;
  /**
   * sm 420px confirmations · md 560px forms (default) · lg 760px pickers and longer forms ·
   * xl 960px tables and multi-section detail. Full screen on phones.
   */
  size?: ModalSize;
  /** Submitting: Escape, backdrop and ✕ are blocked. */
  busy?: boolean;
  /** Overrides automatic dirty tracking (see useDialogLayer). */
  dirty?: boolean;
};

/**
 * Use a modal for one focused task or decision. Read-only record details belong in SlideOverDrawer
 * (keeps the list in view); deep, linkable records belong on their own page.
 */
export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  footerStart,
  headerExtra,
  error,
  size = "md",
  busy = false,
  dirty,
}: ModalProps) {
  const t = useT();
  const titleId = useId();
  const descriptionId = useId();
  const isClient = useIsClient();
  const { layerRef, panelRef, backdropProps, panelProps, requestClose, confirmingDiscard, keepEditing, discard } =
    useDialogLayer({ open, onClose, busy, dirty });
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) {
      bodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [error]);

  if (!open || !isClient) {
    return null;
  }

  return createPortal(
    <div className="overlay" role="presentation" ref={layerRef} {...backdropProps}>
      <div
        ref={panelRef}
        className={`modal modal-panel card modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        aria-busy={busy || undefined}
        tabIndex={-1}
        {...panelProps}
      >
        <header className="modal-header">
          <div className="modal-header-text">
            <div className="modal-title-row">
              <h2 id={titleId}>{title}</h2>
              {headerExtra}
            </div>
            {description ? (
              <p className="sub" id={descriptionId}>
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="btn icon-only ghost modal-close"
            aria-label={t("common.close")}
            disabled={busy}
            onClick={() => requestClose("button")}
          >
            <IconX size={18} />
          </button>
        </header>
        <div className="modal-body" ref={bodyRef} data-dialog-body>
          {error ? (
            <div className="alert alert--danger" role="alert">
              {error}
            </div>
          ) : null}
          {children}
        </div>
        {confirmingDiscard ? (
          <DiscardChangesBar className="modal-footer" onKeepEditing={keepEditing} onDiscard={discard} />
        ) : footer || footerStart ? (
          <footer className="modal-footer">
            {footerStart ? <div className="modal-footer-start">{footerStart}</div> : null}
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function DiscardChangesBar({
  className,
  onKeepEditing,
  onDiscard,
}: {
  className: string;
  onKeepEditing: () => void;
  onDiscard: () => void;
}) {
  const t = useT();
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    keepRef.current?.focus();
  }, []);
  return (
    <footer className={`${className} discard-bar`} role="alertdialog" aria-label={t("common.discardPrompt")}>
      <p className="discard-bar-text">{t("common.discardPrompt")}</p>
      <button type="button" className="btn" onClick={onKeepEditing} ref={keepRef}>
        {t("common.keepEditing")}
      </button>
      <button type="button" className="btn btn-danger" onClick={onDiscard}>
        {t("common.discard")}
      </button>
    </footer>
  );
}
