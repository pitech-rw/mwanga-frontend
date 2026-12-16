"use client";

import { useT } from "./locale";

import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconX } from "../icons/icon-set";
import { DiscardChangesBar } from "../modal/modal";
import { useDialogLayer, useIsClient } from "../modal/use-dialog-layer";

export type SlideOverDrawerTab = {
  id: string;
  label: string;
};

type SlideOverDrawerProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: ReactNode;
  /** Next to the title, e.g. a status badge. */
  headerExtra?: ReactNode;
  tabs?: SlideOverDrawerTab[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  /** Submitting: Escape, backdrop and ✕ are blocked. */
  busy?: boolean;
  /** Overrides automatic dirty tracking (see useDialogLayer). */
  dirty?: boolean;
};

/** Side panel over the current page: record details and longer create/edit forms. The list stays in view. */
export function SlideOverDrawer({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  headerExtra,
  tabs,
  activeTab,
  onTabChange,
  busy = false,
  dirty,
}: SlideOverDrawerProps) {
  const t = useT();
  const titleId = useId();
  const tablistId = useId();
  const isClient = useIsClient();
  const { layerRef, panelRef, backdropProps, panelProps, requestClose, confirmingDiscard, keepEditing, discard } =
    useDialogLayer({ open, onClose, busy, dirty });

  if (!open || !isClient) {
    return null;
  }

  return createPortal(
    <div className="drawer-overlay" role="presentation" ref={layerRef} {...backdropProps}>
      <div
        ref={panelRef}
        className="drawer-panel card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy || undefined}
        tabIndex={-1}
        {...panelProps}
      >
        <header className="drawer-header">
          <div className="drawer-header-text">
            <div className="modal-title-row">
              <h2 id={titleId}>{title}</h2>
              {headerExtra}
            </div>
            {description ? <p className="sub">{description}</p> : null}
          </div>
          <button
            type="button"
            className="btn icon-only ghost drawer-close"
            aria-label={t("common.close")}
            disabled={busy}
            onClick={() => requestClose("button")}
          >
            <IconX size={18} />
          </button>
        </header>

        {tabs && tabs.length > 0 ? (
          <div className="drawer-tabs" role="tablist" aria-label={t("drawer.aria.formSections")} id={tablistId}>
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`${tablistId}-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`${tablistId}-${tab.id}-panel`}
                  className={selected ? "drawer-tab drawer-tab-active" : "drawer-tab"}
                  onClick={() => onTabChange?.(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="drawer-body" data-dialog-body>
          {children}
        </div>

        {confirmingDiscard ? (
          <DiscardChangesBar className="drawer-footer" onKeepEditing={keepEditing} onDiscard={discard} />
        ) : footer ? (
          <footer className="drawer-footer">{footer}</footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
