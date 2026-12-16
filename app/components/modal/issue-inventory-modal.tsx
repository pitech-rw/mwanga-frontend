"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { bikeEligibleForFleetAttach, type BikeCreateListRow } from "@/lib/battery-attach-pickers";
import { useT } from "../misc/locale";
import { Modal } from "./modal";

/**
 * `sell-bike` opens the sale form (CreateSaleModal) instead: stock bikes reach owners only through a
 * sale's handover. This modal handles the battery issues.
 */
export type InventoryIssueTarget = {
  inventoryId: number;
  mode: "sell-bike" | "battery-station" | "battery-bike";
  label: string;
  bikeId?: number;
};

type StationOption = { id: number; code: string; name: string };
type BikeOption = { id: number; plateNumber: string; serialNumber?: string };

type IssueInventoryModalProps = {
  open: boolean;
  target: InventoryIssueTarget | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

export function IssueInventoryModal({
  open,
  target,
  onClose,
  onSaved,
  onError,
}: IssueInventoryModalProps) {
  const t = useT();
  const [stations, setStations] = useState<StationOption[]>([]);
  const [bikes, setBikes] = useState<BikeOption[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<number | null>(null);
  const [selectedBikeId, setSelectedBikeId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = useMemo(() => {
    if (!target) {
      return t("modals.issueInventory.titleDefault");
    }
    if (target.mode === "battery-station") {
      return t("modals.issueInventory.titleBatteryStation", { label: target.label });
    }
    return t("modals.issueInventory.titleBatteryBike", { label: target.label });
  }, [target, t]);

  useEffect(() => {
    if (!open || !target) {
      return;
    }

    setError(null);
    setSelectedStationId(null);
    setSelectedBikeId(null);
    setLoading(true);

    let active = true;

    const load = async () => {
      try {
        if (target.mode === "battery-station") {
          const response = await authFetch("/stations");
          if (!response.ok) {
            throw new Error(await userMessageFromResponse("load", response));
          }
          const data = (await response.json()) as unknown;
          if (active && Array.isArray(data)) {
            setStations(
              data
                .map((row) => row as Record<string, unknown>)
                .filter((row) => typeof row.id === "number")
                .map((row) => ({
                  id: row.id as number,
                  code: typeof row.code === "string" ? row.code : "",
                  name: typeof row.name === "string" ? row.name : "",
                })),
            );
          }
        } else {
          const response = await authFetch("/bikes");
          if (!response.ok) {
            throw new Error(await userMessageFromResponse("load", response));
          }
          const data = (await response.json()) as unknown;
          if (active && Array.isArray(data)) {
            setBikes(
              data
                .map((row) => row as Record<string, unknown>)
                // Active or available fleet bikes (owner set) with no pack mounted. Warehouse bikes cannot take a
                // pack until issued to an owner; they get one from the "Issue bike" form instead.
                .filter(
                  (row) =>
                    typeof row.id === "number" &&
                    (row.status === "active" || row.status === "available") &&
                    bikeEligibleForFleetAttach(row as unknown as BikeCreateListRow),
                )
                .map((row) => ({
                  id: row.id as number,
                  plateNumber: typeof row.plateNumber === "string" ? row.plateNumber : `#${row.id}`,
                  serialNumber: typeof row.serialNumber === "string" ? row.serialNumber : undefined,
                })),
            );
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [open, target]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!target) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      let path = "";
      let body: Record<string, unknown> = {};

      if (target.mode === "battery-station") {
        if (selectedStationId === null) {
          setError(t("modals.issueInventory.errorStation"));
          setSaving(false);
          return;
        }
        path = `/inventory/${target.inventoryId}/issue/battery/station`;
        body = { stationId: selectedStationId };
      } else {
        if (selectedBikeId === null) {
          setError(t("modals.issueInventory.errorBike"));
          setSaving(false);
          return;
        }
        path = `/inventory/${target.inventoryId}/issue/battery/bike`;
        body = { bikeId: selectedBikeId };
      }

      const response = await authFetch(path, {
        method: "POST",
        body: JSON.stringify(body),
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

  const formId = "issue-inventory-form";

  return (
    <Modal
      open={open}
      error={error}
      title={title}
      description={t("modals.issueInventory.description")}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button type="submit" form={formId} className="btn primary" disabled={saving || loading}>
            {saving ? t("common.issuing") : t("common.issue")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        {loading ? <p className="sub">{t("modals.issueInventory.loadingOptions")}</p> : null}

        {!loading && target?.mode === "battery-station" ? (
          <label className="field">
            <span>{t("modals.issueInventory.station")}</span>
            <select
              value={selectedStationId ?? ""}
              onChange={(e) => setSelectedStationId(e.target.value ? Number(e.target.value) : null)}
              required
            >
              <option value="">{t("modals.issueInventory.selectStation")}</option>
              {stations.map((station) => (
                <option key={station.id} value={station.id}>
                  {station.code ? `${station.code} — ${station.name}` : station.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {!loading && target?.mode === "battery-bike" ? (
          <label className="field">
            <span>{t("modals.issueInventory.bike")}</span>
            <select
              value={selectedBikeId ?? ""}
              onChange={(e) => setSelectedBikeId(e.target.value ? Number(e.target.value) : null)}
              required
            >
              <option value="">
                {bikes.length === 0 ? t("modals.issueInventory.noBikes") : t("modals.issueInventory.selectBike")}
              </option>
              {bikes.map((bike) => (
                <option key={bike.id} value={bike.id}>
                  {bike.plateNumber}
                  {bike.serialNumber ? ` (${bike.serialNumber})` : ""}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </form>
    </Modal>
  );
}