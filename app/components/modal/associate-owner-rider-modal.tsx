"use client";

import { useT } from "@/app/components/misc/locale";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { RECENT_PICKER_LIMIT, recentPickerOptions } from "@/lib/recent-picker";
import {
  isOwnerRider,
  RIDER_DIRECTORY_PATH,
  riderDirectoryRows,
  riderListOptionLine,
  riderListSearchHaystack,
  type RiderDirectoryFields,
  type RiderListRow,
} from "@/lib/rider-list-format";
import { Modal } from "./modal";
import { PickerSelectionStatus } from "@/app/components/misc/picker-selection-status";

export type OwnerRiderAssociateTarget = {
  id: number;
  name: string;
};

type AssociateOwnerRiderModalProps = {
  open: boolean;
  owner: OwnerRiderAssociateTarget | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

export function AssociateOwnerRiderModal({
  open,
  owner,
  onClose,
  onSaved,
  onError,
}: AssociateOwnerRiderModalProps) {
  const t = useT();
  const [riders, setRiders] = useState<RiderListRow[]>([]);
  const [riderSearch, setRiderSearch] = useState("");
  const [loadingRiders, setLoadingRiders] = useState(false);
  const [riderId, setRiderId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !owner) {
      return;
    }

    setError(null);
    setRiderId(null);
    setRiderSearch("");
    setLoadingRiders(true);

    let active = true;

    const load = async () => {
      try {
        const response = await authFetch(RIDER_DIRECTORY_PATH);
        if (!response.ok) {
          if (active) {
            setRiders([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        // Owners who ride already ride for their own fleet; only rider accounts can be associated.
        setRiders(riderDirectoryRows<RiderListRow & RiderDirectoryFields>(data).filter((row) => !isOwnerRider(row)));
      } catch {
        if (active) {
          setRiders([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingRiders(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, owner]);

  const filteredRiders = useMemo(
    () =>
      recentPickerOptions(
        riders,
        riderSearch,
        riderId,
        (rider, needle) => riderListSearchHaystack(rider).includes(needle),
        true,
      ),
    [riderId, riderSearch, riders],
  );

  const selectedRider = useMemo(
    () => (riderId != null ? riders.find((rider) => rider.id === riderId) : undefined),
    [riderId, riders],
  );

  if (!owner) {
    return null;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    if (riderId === null) {
      setError(t("modals.associateRider.errorSelect"));
      setSaving(false);
      return;
    }

    try {
      const response = await authFetch(`/users/${riderId}`, {
        method: "PATCH",
        body: JSON.stringify({ ownerId: owner.id }),
      });

      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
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

  const formId = "associate-owner-rider-form";

  return (
    <Modal
      open={open}
      error={error}
      title={t("modals.associateRider.title")}
      description={t("modals.associateRider.description", { owner: owner.name })}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button type="submit" form={formId} className="btn primary" disabled={saving || loadingRiders || riderId === null}>
            {saving ? t("common.saving") : t("common.saveAssociation")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        <p className="sub">{t("modals.associateRider.intro")}</p>

        <label className="field">
          <span>
            {t("modals.associateRider.findRider")}
            <span className="sub"> {t("modals.picker.recentSearchHint", { limit: RECENT_PICKER_LIMIT })}</span>
          </span>
          <input
            type="search"
            value={riderSearch}
            disabled={loadingRiders || saving}
            onChange={(event) => setRiderSearch(event.target.value)}
            placeholder={t("modals.picker.searchRiderFull")}
            autoComplete="off"
          />
        </label>

        {loadingRiders ? (
          <p className="sub">{t("modals.picker.loadingRiders")}</p>
        ) : (
          <label className="field">
            <span>
              {t("modals.associateRider.riderField")} ({t("modals.picker.shownCount", { count: filteredRiders.length })}
              {!riderSearch.trim() ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT }) : ""})
              <span className="col-required" aria-hidden="true">
                {" "}
                *
              </span>
            </span>
            <select
              value={riderId != null ? String(riderId) : ""}
              disabled={saving || filteredRiders.length === 0}
              required
              onChange={(event) => {
                const value = event.target.value;
                setRiderId(value === "" ? null : Number(value));
              }}
              size={Math.min(8, Math.max(4, filteredRiders.length || 4))}
              className="station-picker create-wallet-user-select"
            >
              <option value="">{filteredRiders.length === 0 ? t("common.noMatches") : t("modals.picker.chooseRider")}</option>
              {filteredRiders.map((rider) => (
                <option key={rider.id} value={String(rider.id)}>
                  {riderListOptionLine(rider)}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedRider ? (
          <PickerSelectionStatus disabled={saving || loadingRiders} onClear={() => setRiderId(null)}>
            {riderListOptionLine(selectedRider)}
          </PickerSelectionStatus>
        ) : null}
      </form>
    </Modal>
  );
}