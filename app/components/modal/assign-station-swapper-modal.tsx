"use client";

import { useT } from "@/app/components/misc/locale";

import { FormEvent, useEffect, useRef, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { patchStationSwapperAssignments } from "@/lib/patch-station-swappers";
import { usersListPath } from "@/lib/users-list-query";
import { Modal } from "./modal";
import { SwapperMultiPicker, type SwapperPickerRow } from "@/app/components/misc/swapper-multi-picker";

export type StationSwapperAssignTarget = {
  id: number;
  code: string;
  name: string;
};

type AssignStationSwapperModalProps = {
  open: boolean;
  station: StationSwapperAssignTarget | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

function stationLabel(station: StationSwapperAssignTarget): string {
  return `${station.code} — ${station.name}`;
}

export function AssignStationSwapperModal({
  open,
  station,
  onClose,
  onSaved,
  onError,
}: AssignStationSwapperModalProps) {
  const t = useT();
  const [swappers, setSwappers] = useState<SwapperPickerRow[]>([]);
  const [loadingSwappers, setLoadingSwappers] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const initialSelectedIdsRef = useRef<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !station) {
      return;
    }

    setError(null);
    setSelectedIds(new Set());
    initialSelectedIdsRef.current = new Set();
    setLoadingSwappers(true);

    let active = true;

    const load = async () => {
      try {
        const response = await authFetch(usersListPath("swapper"));
        if (!response.ok) {
          if (active) {
            setSwappers([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }

        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }

        const rows = Array.isArray(data) ? (data as SwapperPickerRow[]) : [];
        setSwappers(rows);

        const assignedIds = new Set(
          rows.filter((user) => user.stationId === station.id).map((user) => user.id),
        );
        initialSelectedIdsRef.current = assignedIds;
        setSelectedIds(new Set(assignedIds));
      } catch {
        if (active) {
          setSwappers([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingSwappers(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [open, station]);

  if (!station) {
    return null;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const result = await patchStationSwapperAssignments({
        stationId: station.id,
        initialIds: initialSelectedIdsRef.current,
        nextIds: selectedIds,
      });
      if (!result.ok) {
        setError(result.message);
        onError?.(result.message);
        return;
      }

      onSaved?.();
      onClose();
    } catch {
      const message = userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setSaving(false);
    }
  };

  const formId = "assign-station-swapper-form";

  return (
    <Modal
      open={open}
      variant="panel"
      title={t("modals.assignSwapper.title")}
      description={t("modals.assignSwapper.description", { station: stationLabel(station) })}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            form={formId}
            className="btn primary"
            disabled={saving || loadingSwappers}
          >
            {saving ? t("common.saving") : t("modals.assignSwapper.save")}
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

        <SwapperMultiPicker
          key={station.id}
          swappers={swappers}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          disabled={saving}
          loading={loadingSwappers}
          currentStationId={station.id}
        />
      </form>
    </Modal>
  );
}