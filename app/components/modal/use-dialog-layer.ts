"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type PointerEvent, type MouseEvent } from "react";

/**
 * Shared behaviour for every modal and drawer (one "layer" each):
 * - background inert while open (`#app-root` plus any lower layer), so Tab stays inside the top layer;
 * - first field (or `[data-autofocus]`) focused on open, focus returned to the opener on close;
 * - body scroll locked while any layer is open;
 * - Escape / backdrop / ✕ close a clean layer; a dirty one (the user typed or picked something) ignores the
 *   backdrop and asks before discarding; a busy one (submitting) cannot be closed.
 *
 * Layers render through a portal into `document.body`, outside `#app-root`, so toasts stay on top and usable.
 */

const layers: HTMLElement[] = [];
let scrollLocks = 0;
let previousBodyOverflow = "";

function syncInert() {
  const root = document.getElementById("app-root");
  if (root) {
    root.inert = layers.length > 0;
  }
  layers.forEach((layer, index) => {
    layer.inert = index < layers.length - 1;
  });
}

const FIELD_SELECTOR = [
  "input:not([type=hidden]):not([type=search]):not(:disabled)",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "input[type=search]:not(:disabled)",
].join(", ");

function initialFocusTarget(panel: HTMLElement): HTMLElement {
  const body = panel.querySelector<HTMLElement>("[data-dialog-body]") ?? panel;
  return (
    panel.querySelector<HTMLElement>("[data-autofocus]") ??
    body.querySelector<HTMLElement>(FIELD_SELECTOR) ??
    panel
  );
}

const subscribeNever = () => () => {};

/** True once mounted in the browser; portals need `document`. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

export type CloseSource = "backdrop" | "escape" | "button";

type DialogLayerOptions = {
  open: boolean;
  onClose: () => void;
  /** Submitting: every close path is blocked. */
  busy?: boolean;
  /** Overrides automatic dirty tracking (any input/change inside the layer, search boxes excepted). */
  dirty?: boolean;
};

export function useDialogLayer({ open, onClose, busy = false, dirty }: DialogLayerOptions) {
  const layerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);

  // Reset per opening (state adjusted during render, not in an effect).
  if (open !== wasOpen) {
    setWasOpen(open);
    setTouched(false);
    setConfirmingDiscard(false);
  }

  const isDirty = dirty ?? touched;
  const latest = useRef({ onClose, busy, isDirty });
  useEffect(() => {
    latest.current = { onClose, busy, isDirty };
  });

  const requestClose = useCallback((source: CloseSource) => {
    const { onClose: close, busy: isBusy, isDirty: hasChanges } = latest.current;
    if (isBusy) {
      return;
    }
    if (hasChanges) {
      if (source !== "backdrop") {
        setConfirmingDiscard(true);
      }
      return;
    }
    close();
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    const layer = layerRef.current;
    const panel = panelRef.current;
    if (!layer || !panel) {
      return;
    }

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    layers.push(layer);
    syncInert();
    if (scrollLocks++ === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    if (!panel.contains(document.activeElement)) {
      initialFocusTarget(panel).focus({ preventScroll: true });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || layers[layers.length - 1] !== layer || event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      requestClose("escape");
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const index = layers.indexOf(layer);
      if (index >= 0) {
        layers.splice(index, 1);
      }
      syncInert();
      if (--scrollLocks === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
      if (opener?.isConnected && !opener.closest("[inert]")) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open, requestClose]);

  // Backdrop: close only when the press both started and ended on the backdrop (not a text-selection drag).
  const pressStartedOnBackdrop = useRef(false);
  const backdropProps = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      pressStartedOnBackdrop.current = event.target === event.currentTarget;
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (pressStartedOnBackdrop.current && event.target === event.currentTarget) {
        requestClose("backdrop");
      }
      pressStartedOnBackdrop.current = false;
    },
  };

  const markTouched = (event: FormEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (touched || (target instanceof HTMLInputElement && target.type === "search") || target.closest("[data-dialog-pristine]")) {
      return;
    }
    setTouched(true);
  };
  const panelProps = { onInput: markTouched, onChange: markTouched };

  return {
    layerRef,
    panelRef,
    backdropProps,
    panelProps,
    requestClose,
    confirmingDiscard,
    keepEditing: () => setConfirmingDiscard(false),
    discard: () => {
      setConfirmingDiscard(false);
      latest.current.onClose();
    },
  };
}
