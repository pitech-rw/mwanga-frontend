"use client";

import { FormEvent, useEffect, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import { translateEnum } from "@/lib/i18n/translate";
import { isOwnerRider, RIDER_DIRECTORY_PATH, riderDirectoryRows, riderFleetOwnerId, type RiderDirectoryFields } from "@/lib/rider-list-format";
import {
  cents,
  formatSaleDate,
  formatSaleMoney,
  INSTALMENT_FREQUENCIES,
  newIdempotencyKey,
  type InstalmentFrequency,
  type SalePaymentPlan,
  type SaleRow,
} from "@/lib/sales";
import { walletUserLabel } from "@/lib/wallet-row-helpers";
import { useLocale } from "../misc/locale";
import { Modal } from "./modal";

type OwnerOption = { id: number; name: string; userId: number | null };
type BikeOption = { id: number; plateNumber: string; model: string };
type RiderOption = { id: number; label: string; ownerId: number | null };

/** "" = decide at handover, "buyer" = the owner's own account, otherwise a fleet rider's user id. */
type RiderChoice = "" | "buyer" | `${number}`;

type CreateSaleModalProps = {
  open: boolean;
  /** Preselects a stock bike (e.g. "Sell bike" from the inventory table). */
  initialBikeId?: number | null;
  onClose: () => void;
  onCreated?: (sale: SaleRow) => void;
  onError?: (message: string) => void;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function addFrequency(start: Date, frequency: InstalmentFrequency, steps: number): Date {
  if (frequency === "monthly") {
    const next = new Date(start);
    next.setUTCMonth(next.getUTCMonth() + steps);
    return next;
  }
  return new Date(start.getTime() + steps * (frequency === "weekly" ? 7 : 1) * DAY_MS);
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function CreateSaleModal({ open, initialBikeId, onClose, onCreated, onError }: CreateSaleModalProps) {
  const { t, locale } = useLocale();
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [bikes, setBikes] = useState<BikeOption[]>([]);
  const [riders, setRiders] = useState<RiderOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);

  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [bikeId, setBikeId] = useState<number | null>(null);
  const [plan, setPlan] = useState<SalePaymentPlan>("full");
  const [listPrice, setListPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [deposit, setDeposit] = useState("");
  const [instalmentAmount, setInstalmentAmount] = useState("");
  const [instalmentCount, setInstalmentCount] = useState("");
  const [frequency, setFrequency] = useState<InstalmentFrequency>("weekly");
  const [firstDueDate, setFirstDueDate] = useState("");
  const [rider, setRider] = useState<RiderChoice>("");
  const [warranty, setWarranty] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    const reset = () => {
      setError(null);
      setIdempotencyKey(newIdempotencyKey());
      setOwnerId(null);
      setBikeId(initialBikeId ?? null);
      setPlan("full");
      setListPrice("");
      setDiscount("");
      setDeposit("");
      setInstalmentAmount("");
      setInstalmentCount("");
      setFrequency("weekly");
      setFirstDueDate(isoDay(new Date(Date.now() + 7 * DAY_MS)));
      setRider("");
      setWarranty("");
      setNotes("");
      setLoading(true);
    };

    const load = async () => {
      try {
        const [ownersResponse, stockResponse, heldResponse, ridersResponse] = await Promise.all([
          authFetch("/owners"),
          authFetch("/inventory?kind=bike"),
          authFetch("/sales?status=reserved"),
          authFetch(RIDER_DIRECTORY_PATH),
        ]);
        for (const response of [ownersResponse, stockResponse, heldResponse, ridersResponse]) {
          if (!response.ok) {
            throw new Error(await userMessageFromResponse("load", response));
          }
        }
        const ownersData = (await ownersResponse.json()) as Record<string, unknown>[];
        const stockData = (await stockResponse.json()) as { bike?: Record<string, unknown> | null }[];
        const heldData = (await heldResponse.json()) as { bikeId: number }[];
        const ridersData = (await ridersResponse.json()) as unknown;
        if (!active) {
          return;
        }
        const held = new Set(heldData.map((sale) => sale.bikeId));
        setOwners(
          ownersData
            .filter((row) => typeof row.id === "number" && (row.status ?? "active") === "active")
            .map((row) => ({
              id: row.id as number,
              name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : `#${String(row.id)}`,
              userId: typeof row.userId === "number" ? row.userId : null,
            })),
        );
        setBikes(
          stockData
            .map((item) => item.bike)
            .filter((bike): bike is Record<string, unknown> => !!bike && typeof bike.id === "number")
            .filter((bike) => !held.has(bike.id as number) || bike.id === initialBikeId)
            .map((bike) => ({
              id: bike.id as number,
              plateNumber:
                typeof bike.plateNumber === "string"
                  ? bike.plateNumber
                  : typeof bike.chassisNumber === "string"
                    ? bike.chassisNumber
                    : `#${String(bike.id)}`,
              model: typeof bike.model === "string" ? bike.model : "",
            })),
        );
        setRiders(
          riderDirectoryRows<Record<string, unknown> & RiderDirectoryFields>(ridersData)
            // Owners who ride are offered through "the buyer rides it", not as fleet riders.
            .filter((row) => typeof row.id === "number" && !isOwnerRider(row))
            .map((row) => ({ id: row.id as number, label: walletUserLabel(row), ownerId: riderFleetOwnerId(row) })),
        );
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
    // Deferred like the other panels' loaders: the form resets and loads once the modal has opened.
    queueMicrotask(() => {
      if (active) {
        reset();
        void load();
      }
    });
    return () => {
      active = false;
    };
  }, [open, initialBikeId]);

  const owner = owners.find((o) => o.id === ownerId) ?? null;
  const fleetRiders = riders.filter((r) => ownerId != null && r.ownerId === ownerId);
  const money = (amount: number) => formatSaleMoney(amount / 100, locale);

  const totalCents = cents(listPrice) - cents(discount);

  /** Mirrors the server's check (sale-terms.ts) so the form explains the plan before submitting. */
  const preview = (() => {
    if (plan !== "instalment" || !listPrice) {
      return null;
    }
    const financed = totalCents - cents(deposit);
    const each = cents(instalmentAmount);
    const count = Number(instalmentCount);
    if (financed <= 0 || each <= 0 || !Number.isInteger(count) || count < 1) {
      return null;
    }
    const valid = each * count >= financed && each * (count - 1) < financed;
    if (!valid) {
      return { valid: false as const, text: t("sales.create.previewInvalid", { financed: money(financed) }) };
    }
    const end = firstDueDate ? addFrequency(new Date(`${firstDueDate}T00:00:00Z`), frequency, count - 1) : null;
    return {
      valid: true as const,
      text: t("sales.create.preview", {
        financed: money(financed),
        count,
        last: money(financed - each * (count - 1)),
        end: end ? formatSaleDate(end.toISOString(), locale) : "—",
      }),
    };
  })();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (ownerId == null) {
      setError(t("sales.create.selectOwner"));
      return;
    }
    if (bikeId == null) {
      setError(t("sales.create.selectBike"));
      return;
    }

    const riderUserId = rider === "buyer" ? owner?.userId ?? undefined : rider ? Number(rider) : undefined;
    const body: Record<string, unknown> = {
      ownerId,
      bikeId,
      paymentPlan: plan,
      listPrice: Number(listPrice),
      idempotencyKey,
    };
    if (discount) body.discountAmount = Number(discount);
    if (riderUserId != null) body.riderUserId = riderUserId;
    if (warranty) body.warrantyMonths = Number(warranty);
    if (notes.trim()) body.notes = notes.trim();
    if (plan === "instalment") {
      body.depositAmount = Number(deposit || 0);
      body.instalmentAmount = Number(instalmentAmount);
      body.instalmentCount = Number(instalmentCount);
      body.instalmentFrequency = frequency;
      body.firstDueDate = firstDueDate ? new Date(`${firstDueDate}T00:00:00Z`).toISOString() : undefined;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await authFetch("/sales", { method: "POST", body: JSON.stringify(body) });
      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
        return;
      }
      onCreated?.((await response.json()) as SaleRow);
      onClose();
    } catch {
      const message = userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setSaving(false);
    }
  };

  const formId = "create-sale-form";

  return (
    <Modal
      open={open}
      size="lg"
      error={error}
      title={t("sales.create.title")}
      description={t("sales.create.description")}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {t("sales.detail.close")}
          </button>
          <button type="submit" form={formId} className="btn primary" disabled={saving || loading}>
            {saving ? t("sales.create.saving") : t("sales.create.submit")}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        {loading ? <p className="sub">{t("sales.detail.loading")}</p> : null}

        {!loading ? (
          <>
            <label className="field">
              <span>{t("sales.create.owner")}</span>
              <select
                value={ownerId ?? ""}
                required
                onChange={(e) => {
                  setOwnerId(e.target.value ? Number(e.target.value) : null);
                  setRider("");
                }}
              >
                <option value="">{t("sales.create.ownerPlaceholder")}</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <small className="sub">{t("sales.create.ownerHint")}</small>
            </label>

            <label className="field">
              <span>{t("sales.create.bike")}</span>
              <select value={bikeId ?? ""} required onChange={(e) => setBikeId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">{bikes.length === 0 ? t("sales.create.noBikes") : t("sales.create.bikePlaceholder")}</option>
                {bikes.map((bike) => (
                  <option key={bike.id} value={bike.id}>
                    {bike.plateNumber}
                    {bike.model ? ` · ${bike.model}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <div className="field">
              <span className="field-label">{t("sales.create.plan")}</span>
              <div className="segmented" role="radiogroup" aria-label={t("sales.create.plan")}>
                {(["full", "instalment"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={plan === option}
                    className="segmented-option"
                    onClick={() => setPlan(option)}
                  >
                    {translateEnum(locale, option)}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-row">
              <label className="field">
                <span>{t("sales.create.listPrice")}</span>
                <input type="number" min="0.01" step="0.01" required value={listPrice} onChange={(e) => setListPrice(e.target.value)} />
              </label>
              <label className="field">
                <span>{t("sales.create.discount")}</span>
                <input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </label>
            </div>
            {listPrice ? <p className="sub">{t("sales.create.total", { amount: money(totalCents) })}</p> : null}

            {plan === "instalment" ? (
              <>
                <div className="field-row">
                  <label className="field">
                    <span>{t("sales.create.deposit")}</span>
                    <input type="number" min="0" step="0.01" required value={deposit} onChange={(e) => setDeposit(e.target.value)} />
                  </label>
                  <label className="field">
                    <span>{t("sales.create.frequency")}</span>
                    <select value={frequency} onChange={(e) => setFrequency(e.target.value as InstalmentFrequency)}>
                      {INSTALMENT_FREQUENCIES.map((f) => (
                        <option key={f} value={f}>
                          {translateEnum(locale, f)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span>{t("sales.create.instalmentAmount")}</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={instalmentAmount}
                      onChange={(e) => setInstalmentAmount(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>{t("sales.create.instalmentCount")}</span>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      step="1"
                      required
                      value={instalmentCount}
                      onChange={(e) => setInstalmentCount(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>{t("sales.create.firstDueDate")}</span>
                    <input type="date" required value={firstDueDate} onChange={(e) => setFirstDueDate(e.target.value)} />
                  </label>
                </div>
                {preview ? (
                  <p className={preview.valid ? "sub" : "form-error"} role={preview.valid ? undefined : "alert"}>
                    {preview.text}
                  </p>
                ) : null}
              </>
            ) : null}

            <label className="field">
              <span>{t("sales.create.rider")}</span>
              <select value={rider} onChange={(e) => setRider(e.target.value as RiderChoice)} disabled={ownerId == null}>
                <option value="">{t("sales.create.riderLater")}</option>
                <option value="buyer" disabled={owner != null && owner.userId == null}>
                  {owner != null && owner.userId == null ? t("sales.create.riderBuyerNoAccount") : t("sales.create.riderBuyer")}
                </option>
                {fleetRiders.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              {owner != null && owner.userId == null ? <small className="sub">{t("sales.create.riderBuyerHint")}</small> : null}
            </label>

            <div className="field-row">
              <label className="field">
                <span>{t("sales.create.warranty")}</span>
                <input type="number" min="0" max="120" step="1" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
              </label>
            </div>
            <label className="field">
              <span>{t("sales.create.notes")}</span>
              <textarea rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
          </>
        ) : null}
      </form>
    </Modal>
  );
}
