"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "../lib/api-errors";
import { authFetch, getStoredUser } from "../lib/auth";
import {
  assignSwapBattery,
  completeSwapStep,
  fetchStationAvailableBatteries,
  uploadSwapBatteryPercentagePhoto,
  type AssignBatteryResponse,
  type StationAvailableBattery,
  type SwapCompleteAction,
  type SwapFeeQuote,
} from "../lib/swap-operate";
import { Modal } from "./modal";
import { useT } from "./locale";

export type OperateSwapSeed = {
  swapId?: number;
  stationId?: number;
  bikeId?: number;
  userId?: number;
  status?: string;
  incomingSerial?: string;
  outgoingSerial?: string;
};

type OperateSwapModalProps = {
  open: boolean;
  seed?: OperateSwapSeed | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

type MeProfile = {
  id: number;
  stationId?: number | null;
};

async function loadProfile(): Promise<MeProfile | null> {
  try {
    const response = await authFetch("/auth/me?view=full");
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as MeProfile;
    return data;
  } catch {
    return null;
  }
}

function feeQuoteLines(quote: SwapFeeQuote): string {
  return [
    `${quote.incomingSoc}% → ${quote.incomingValue} ${quote.currency}`,
    `${quote.outgoingSoc}% → ${quote.outgoingValue} ${quote.currency}`,
    `Fee: ${quote.fee} ${quote.currency}`,
  ].join(" · ");
}

export function OperateSwapModal({ open, seed, onClose, onSaved, onError }: OperateSwapModalProps) {
  const t = useT();
  const sessionUser = getStoredUser();

  const [swapperId, setSwapperId] = useState("");
  const [userId, setUserId] = useState("");
  const [stationId, setStationId] = useState("");
  const [bikeId, setBikeId] = useState("");
  const [incomingSerial, setIncomingSerial] = useState("");
  const [outgoingSerial, setOutgoingSerial] = useState("");
  const [notes, setNotes] = useState("");

  const [availableBatteries, setAvailableBatteries] = useState<StationAvailableBattery[]>([]);
  const [loadingBatteries, setLoadingBatteries] = useState(false);
  const [assignResult, setAssignResult] = useState<AssignBatteryResponse | null>(null);
  const [swapId, setSwapId] = useState<number | null>(null);
  const [swapStatus, setSwapStatus] = useState<string | null>(null);
  const [feeQuote, setFeeQuote] = useState<SwapFeeQuote | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoUploaded, setPhotoUploaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setAvailableBatteries([]);
    setAssignResult(null);
    setSwapId(seed?.swapId ?? null);
    setSwapStatus(seed?.status ?? null);
    setFeeQuote(null);
    setPhotoFile(null);
    setPhotoUploaded(false);
    setError(null);
    setSwapperId(sessionUser?.type === "swapper" ? String(sessionUser.id) : "");
    setUserId(seed?.userId != null ? String(seed.userId) : "");
    setStationId(seed?.stationId != null ? String(seed.stationId) : "");
    setBikeId(seed?.bikeId != null ? String(seed.bikeId) : "");
    setIncomingSerial(seed?.incomingSerial ?? "");
    setOutgoingSerial(seed?.outgoingSerial ?? "");
    setNotes("");
  }, [seed, sessionUser]);

  useEffect(() => {
    if (!open) {
      return;
    }
    resetForm();
    if (seed?.swapId != null) {
      let active = true;
      setSwapId(seed.swapId);
      setSwapStatus(seed.status ?? "assigned");
      void authFetch(`/swaps/${seed.swapId}`)
        .then(async (response) => {
          if (!response.ok || !active) {
            return;
          }
          const row = (await response.json()) as Record<string, unknown>;
          const photo =
            typeof row.batteryPercentagePhotoUrl === "string" ? row.batteryPercentagePhotoUrl.trim() : "";
          if (photo) {
            setPhotoUploaded(true);
          }
          if (typeof row.fee !== "undefined" && row.fee != null) {
            const swapFee = Number(row.fee);
            if (Number.isFinite(swapFee)) {
              const oldBat = row.oldBattery;
              const newBat = row.newBattery;
              const inSoc =
                oldBat && typeof oldBat === "object" && typeof (oldBat as { soc?: unknown }).soc === "number"
                  ? (oldBat as { soc: number }).soc
                  : 0;
              const outSoc =
                newBat && typeof newBat === "object" && typeof (newBat as { soc?: unknown }).soc === "number"
                  ? (newBat as { soc: number }).soc
                  : 0;
              setFeeQuote({
                fullBatteryFee: 0,
                incomingSoc: inSoc,
                outgoingSoc: outSoc,
                incomingValue: 0,
                outgoingValue: 0,
                fee: swapFee,
                currency: "—",
              });
            }
          }
        })
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }
    let active = true;
    void loadProfile().then((profile) => {
      if (!active) {
        return;
      }
      if (profile?.stationId != null && seed?.stationId == null) {
        setStationId(String(profile.stationId));
      }
      if (profile?.id != null && sessionUser?.type === "swapper") {
        setSwapperId(String(profile.id));
      }
    });
    return () => {
      active = false;
    };
  }, [open, resetForm, seed?.stationId, sessionUser?.type]);

  const assigned = swapId != null;

  const loadAvailable = async () => {
    const sid = Number(stationId);
    if (!Number.isFinite(sid) || sid < 1) {
      setError(t("modals.operateSwap.errorStation"));
      return;
    }
    setError(null);
    setLoadingBatteries(true);
    try {
      const rows = await fetchStationAvailableBatteries(sid);
      setAvailableBatteries(rows);
      if (rows.length === 0) {
        setError(t("modals.operateSwap.errorNoAvailable"));
      }
    } catch (err) {
      setAvailableBatteries([]);
      const message = err instanceof Error ? err.message : userMessageForNetwork("load");
      setError(message);
      onError?.(message);
    } finally {
      setLoadingBatteries(false);
    }
  };

  const verifyIncoming = async () => {
    const serial = incomingSerial.trim();
    if (!serial) {
      setError(t("modals.operateSwap.errorIncoming"));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const encoded = encodeURIComponent(serial);
      const response = await authFetch(`/batteries/serial/${encoded}`);
      if (!response.ok) {
        throw new Error(await userMessageFromResponse("load", response));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : userMessageForNetwork("load");
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const onAssign = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body = {
        swapperId: Number(swapperId),
        userId: Number(userId),
        stationId: Number(stationId),
        bikeId: Number(bikeId),
        incomingBatterySerialNumber: incomingSerial.trim(),
        outgoingBatterySerialNumber: outgoingSerial.trim(),
        notes: notes.trim() || undefined,
      };
      const result = await assignSwapBattery(body);
      setAssignResult(result);
      setSwapId(result.assignment.swapId);
      setSwapStatus(String(result.swap.status ?? "assigned"));
      setFeeQuote(result.assignment.feeQuote);
      onSaved?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  };

  const onUploadPhoto = async () => {
    if (swapId == null || !photoFile) {
      setError(t("modals.operateSwap.errorPhoto"));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await uploadSwapBatteryPercentagePhoto(swapId, photoFile);
      setPhotoUploaded(true);
      onSaved?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  };

  const onComplete = async (action: SwapCompleteAction) => {
    if (swapId == null) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const swapper = Number(swapperId);
      const updated = await completeSwapStep(
        swapId,
        action,
        Number.isFinite(swapper) && swapper > 0 ? swapper : undefined,
      );
      setSwapStatus(typeof updated.status === "string" ? updated.status : action);
      onSaved?.();
      if (action === "completed" || action === "failed" || action === "cancelled") {
        onClose();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  };

  const batteryOptions = useMemo(
    () =>
      [...availableBatteries].sort((a, b) =>
        a.serialNumber.localeCompare(b.serialNumber, undefined, { sensitivity: "base" }),
      ),
    [availableBatteries],
  );

  const canCompleteForward =
    photoUploaded || Boolean(assignResult?.swap.batteryPercentagePhotoUrl);

  const formId = "operate-swap-form";

  return (
    <Modal
      open={open}
      variant="panel"
      title={t("modals.operateSwap.title")}
      description={t("modals.operateSwap.description")}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {t("common.close")}
          </button>
          {!assigned ? (
            <button type="submit" form={formId} className="btn primary" disabled={busy}>
              {busy ? t("common.saving") : t("modals.operateSwap.assign")}
            </button>
          ) : null}
        </>
      }
    >
      {error ? <p className="resource-error">{error}</p> : null}

      {!assigned ? (
        <form id={formId} className="form-stack" onSubmit={onAssign}>
          <div className="field">
            <label htmlFor="operate-swapper-id">{t("modals.operateSwap.swapperId")}</label>
            <input
              id="operate-swapper-id"
              type="number"
              min={1}
              required
              value={swapperId}
              onChange={(e) => setSwapperId(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="operate-user-id">{t("modals.operateSwap.riderId")}</label>
            <input
              id="operate-user-id"
              type="number"
              min={1}
              required
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="operate-station-id">{t("modals.operateSwap.stationId")}</label>
            <input
              id="operate-station-id"
              type="number"
              min={1}
              required
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
            />
          </div>
          <div className="field" style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <button type="button" className="btn" onClick={() => void loadAvailable()} disabled={loadingBatteries}>
              {loadingBatteries ? "Loading…" : t("modals.operateSwap.loadAvailable")}
            </button>
          </div>
          <div className="field">
            <label htmlFor="operate-bike-id">{t("modals.operateSwap.bikeId")}</label>
            <input
              id="operate-bike-id"
              type="number"
              min={1}
              required
              value={bikeId}
              onChange={(e) => setBikeId(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="operate-incoming">{t("modals.operateSwap.incomingSerial")}</label>
            <div className="field-row" style={{ display: "flex", gap: 8 }}>
              <input
                id="operate-incoming"
                type="text"
                required
                value={incomingSerial}
                onChange={(e) => setIncomingSerial(e.target.value)}
                className="grow"
              />
              <button type="button" className="btn" onClick={() => void verifyIncoming()} disabled={busy}>
                {t("modals.operateSwap.verify")}
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="operate-outgoing">{t("modals.operateSwap.outgoingSerial")}</label>
            {batteryOptions.length > 0 ? (
              <select
                id="operate-outgoing"
                required
                value={outgoingSerial}
                onChange={(e) => setOutgoingSerial(e.target.value)}
              >
                <option value="">{t("modals.operateSwap.pickOutgoing")}</option>
                {batteryOptions.map((pack) => (
                  <option key={pack.id} value={pack.serialNumber}>
                    {pack.serialNumber} · {pack.soc}% SOC
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="operate-outgoing"
                type="text"
                required
                value={outgoingSerial}
                onChange={(e) => setOutgoingSerial(e.target.value)}
                placeholder={t("modals.operateSwap.outgoingPlaceholder")}
              />
            )}
          </div>
          <div className="field">
            <label htmlFor="operate-notes">{t("fields.keys.notes")}</label>
            <textarea id="operate-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </form>
      ) : (
        <div className="form-stack">
          <p>
            <strong>{t("modals.operateSwap.swapId")}:</strong> {swapId}
            {swapStatus ? ` · ${swapStatus}` : null}
          </p>
          {feeQuote ? (
            <p className="record-detail-summary-label">{feeQuoteLines(feeQuote)}</p>
          ) : null}

          <div className="field">
            <label htmlFor="operate-photo">{t("modals.operateSwap.photo")}</label>
            <input
              id="operate-photo"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setPhotoFile(file);
                setPhotoUploaded(false);
              }}
            />
            <button
              type="button"
              className="btn"
              style={{ marginTop: 8 }}
              disabled={busy || !photoFile}
              onClick={() => void onUploadPhoto()}
            >
              {photoUploaded ? t("modals.operateSwap.photoUploaded") : t("modals.operateSwap.uploadPhoto")}
            </button>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {(["collected", "installed", "completed"] as const).map((action) => (
              <button
                key={action}
                type="button"
                className="btn primary"
                disabled={busy || !canCompleteForward}
                onClick={() => void onComplete(action)}
              >
                {action}
              </button>
            ))}
            {(["failed", "cancelled"] as const).map((action) => (
              <button
                key={action}
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void onComplete(action)}
              >
                {action}
              </button>
            ))}
          </div>
          {!canCompleteForward ? (
            <p style={{ opacity: 0.85, fontSize: "0.9rem" }}>{t("modals.operateSwap.photoRequiredBeforeComplete")}</p>
          ) : null}
        </div>
      )}
    </Modal>
  );
}