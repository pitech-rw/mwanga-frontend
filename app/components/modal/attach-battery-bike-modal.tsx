"use client";

import { useT } from "@/app/components/misc/locale";
import type { TranslateFn } from "@/lib/i18n/translate";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { Modal } from "./modal";

export type BatteryBikeAttachTarget = {
  id: number;
  serialNumber?: string;
};

type BikeOption = {
  id: number;
  plateNumber: string;
  serialNumber: string;
  model: string;
  status?: string;
  currentBatteryId?: number | null;
  ownerId?: number | null;
};

type AttachBatteryBikeModalProps = {
  open: boolean;
  battery: BatteryBikeAttachTarget | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

function batteryHeading(battery: BatteryBikeAttachTarget, t: TranslateFn): string {
  return battery.serialNumber
    ? t("modals.attachBatteryBike.batterySerial", { serial: battery.serialNumber })
    : t("modals.attachBatteryBike.batteryId", { id: battery.id });
}

function bikeOptionText(bike: BikeOption, forBatteryId: number, t: TranslateFn): string {
  const busy =
    bike.currentBatteryId != null && bike.currentBatteryId !== forBatteryId
      ? ` ${t("modals.attachBatteryBike.hasBattery")}`
      : "";
  const status = bike.status && bike.status !== "active" ? ` · ${bike.status}` : "";
  return `${bike.id} · ${bike.plateNumber} — ${bike.model} · ${bike.serialNumber}${status}${busy}`;
}

export function AttachBatteryBikeModal({
  open,
  battery,
  onClose,
  onSaved,
  onError,
}: AttachBatteryBikeModalProps) {
  const t = useT();
  const [bikes, setBikes] = useState<BikeOption[]>([]);
  const [loadingBikes, setLoadingBikes] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !battery) {
      return;
    }

    setError(null);
    setQuery("");
    setSelectedId(null);
    setLoadingBikes(true);

    let active = true;

    const load = async () => {
      try {
        const response = await authFetch("/bikes");

        if (!response.ok) {
          if (active) {
            setBikes([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }

        const data = (await response.json()) as unknown;

        if (!active) {
          return;
        }

        setBikes(Array.isArray(data) ? (data as BikeOption[]) : []);
      } catch {
        if (active) {
          setBikes([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingBikes(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [open, battery]);

  // Only fleet bikes (owner set) that are free or already carry this pack: bikes in use with another
  // pack are left out, and warehouse bikes cannot take a pack until issued to an owner.
  const bikeOptions = useMemo(
    () =>
      bikes
        .filter(
          (bike) =>
            bike.ownerId != null &&
            (bike.currentBatteryId == null || bike.currentBatteryId === battery?.id),
        )
        .sort((left, right) =>
        left.plateNumber.localeCompare(right.plateNumber, undefined, { sensitivity: "base" }),
      ),
    [bikes, battery?.id],
  );

  const needle = query.trim().toLowerCase();

  const filteredBikes = useMemo(() => {
    if (!needle) {
      return bikeOptions;
    }

    return bikeOptions.filter((bike) => {
      const haystack = [
        String(bike.id),
        bike.plateNumber,
        bike.serialNumber,
        bike.model,
        bike.status ?? "",
        bike.currentBatteryId != null ? String(bike.currentBatteryId) : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [needle, bikeOptions]);

  const selectedBike = useMemo(
    () => (selectedId != null ? bikeOptions.find((b) => b.id === selectedId) : undefined),
    [bikeOptions, selectedId],
  );

  if (!battery) {
    return null;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    if (selectedId == null) {
      setError(t("modals.attachBatteryBike.errorSelect"));
      return;
    }

    const bike = bikeOptions.find((b) => b.id === selectedId);
    if (
      bike &&
      bike.currentBatteryId != null &&
      bike.currentBatteryId !== battery.id
    ) {
      setError(t("modals.attachBatteryBike.errorHasBattery"));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await authFetch(`/batteries/${battery.id}`, {
        method: "PATCH",
        body: JSON.stringify({ bikeId: selectedId }),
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

  const formId = "attach-battery-bike-form";

  return (
    <Modal
      open={open}
      error={error}
      title={t("modals.attachBatteryBike.title")}
      description={t("modals.attachBatteryBike.description", { battery: batteryHeading(battery, t) })}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            form={formId}
            className="btn primary"
            disabled={saving || loadingBikes || selectedId == null}
          >
            {saving ? t("common.saving") : t("common.attachBattery")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        <label className="field">
          <span>{t("modals.attachBatteryBike.findBike")}</span>
          <input
            type="search"
            value={query}
            disabled={loadingBikes || saving}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("modals.attachBatteryBike.searchPlaceholder")}
            autoComplete="off"
          />
        </label>

        {loadingBikes ? (
          <p className="sub">{t("modals.picker.loadingBikes")}</p>
        ) : (
          <label className="field">
            <span>{t("modals.attachBatteryBike.bikeField")} ({t("modals.picker.shownCount", { count: filteredBikes.length })})</span>
            <select
              value={selectedId != null ? String(selectedId) : ""}
              disabled={saving || filteredBikes.length === 0}
              onChange={(event) => {
                const value = event.target.value;
                setSelectedId(value === "" ? null : Number(value));
              }}
              size={Math.min(8, Math.max(4, filteredBikes.length || 4))}
              className="station-picker"
            >
              <option value="">{filteredBikes.length === 0 ? t("common.noMatches") : t("common.choose")}</option>
              {filteredBikes.map((bike) => (
                <option key={bike.id} value={String(bike.id)}>
                  {bikeOptionText(bike, battery.id, t)}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedBike ? (
          <p className="sub">
            {t("modals.picker.selectedPrefix")} <strong>{bikeOptionText(selectedBike, battery.id, t)}</strong>
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
