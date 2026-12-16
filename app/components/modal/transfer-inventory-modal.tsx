"use client";

import { useEffect, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { useT } from "../misc/locale";
import { Modal } from "./modal";

export type TransferInventoryItem = { id: number; label: string };

type WarehouseOption = { id: number; code: string; name: string };

type TransferInventoryModalProps = {
  open: boolean;
  fromWarehouseId: number;
  items: TransferInventoryItem[];
  onClose: () => void;
  onSaved?: (count: number, destinationLabel: string) => void;
  onError?: (message: string) => void;
};

/** Moves selected stock from one warehouse to another active warehouse (`POST /warehouses/:id/transfer`). */
export function TransferInventoryModal({
  open,
  fromWarehouseId,
  items,
  onClose,
  onSaved,
  onError,
}: TransferInventoryModalProps) {
  const t = useT();
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [toWarehouseId, setToWarehouseId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    const load = async () => {
      setToWarehouseId(null);
      setNotes("");
      setError(null);
      setLoading(true);
      try {
        const response = await authFetch("/warehouses");
        if (!response.ok) {
          if (active) {
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
        setWarehouses(
          rows
            .filter(
              (row) => typeof row.id === "number" && row.id !== fromWarehouseId && row.status === "active",
            )
            .map((row) => ({
              id: row.id as number,
              code: typeof row.code === "string" ? row.code : "",
              name: typeof row.name === "string" ? row.name : `#${row.id}`,
            })),
        );
      } catch {
        if (active) {
          setError(userMessageForNetwork("load"));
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
  }, [open, fromWarehouseId]);

  const destination = warehouses.find((wh) => wh.id === toWarehouseId) ?? null;

  const submit = async () => {
    if (toWarehouseId === null || items.length === 0) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await authFetch(`/warehouses/${fromWarehouseId}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds: items.map((item) => item.id),
          toWarehouseId,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      });
      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
        return;
      }
      onSaved?.(items.length, destination ? `${destination.code} — ${destination.name}` : `#${toWarehouseId}`);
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
      open={open}
      error={error}
      title={t("modals.issueInventory.transferTitle")}
      description={t("modals.issueInventory.transferDescription", { count: items.length })}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => void submit()}
            disabled={saving || toWarehouseId === null || items.length === 0}
          >
            {saving ? t("modals.issueInventory.transferSubmitting") : t("modals.issueInventory.transferSubmit")}
          </button>
        </>
      }
    >
      <ul className="sub">
        {items.slice(0, 8).map((item) => (
          <li key={item.id}>{item.label}</li>
        ))}
        {items.length > 8 ? <li>{t("modals.issueInventory.transferMore", { count: items.length - 8 })}</li> : null}
      </ul>
      <label className="field">
        <span>{t("modals.issueInventory.transferDestination")}</span>
        {loading ? (
          <p className="sub">{t("modals.issueInventory.transferLoading")}</p>
        ) : (
          <select
            value={toWarehouseId != null ? String(toWarehouseId) : ""}
            disabled={saving || warehouses.length === 0}
            onChange={(event) => setToWarehouseId(event.target.value ? Number(event.target.value) : null)}
          >
            <option value="">
              {warehouses.length === 0 ? t("modals.issueInventory.transferNone") : t("modals.issueInventory.transferChoose")}
            </option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={String(wh.id)}>
                {wh.code ? `${wh.code} — ${wh.name}` : wh.name}
              </option>
            ))}
          </select>
        )}
      </label>
      <label className="field">
        <span>{t("modals.issueInventory.transferNotes")}</span>
        <textarea
          value={notes}
          maxLength={2000}
          disabled={saving}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
    </Modal>
  );
}
