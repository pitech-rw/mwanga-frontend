"use client";

import type { TranslateFn } from "@/lib/i18n/translate";
import type { SwapRevenuePreset } from "@/lib/swap-revenue";
import { useT } from "./locale";

export type PeriodPreset = SwapRevenuePreset;

const PERIOD_PRESETS: readonly PeriodPreset[] = ["month", "days", "all"];

export function periodPresetLabel(preset: PeriodPreset, t: TranslateFn): string {
  if (preset === "month") {
    return t("revenue.presets.month");
  }
  return preset === "days" ? t("revenue.presets.days") : t("revenue.presets.all");
}

/** This month / Last 30 days / All time: the periods of the revenue page (see `swapRevenueRangeSearch`). */
export function PeriodPresets({ value, onChange }: { value: PeriodPreset; onChange: (preset: PeriodPreset) => void }) {
  const t = useT();
  return (
    <div className="revenue-presets" role="group" aria-label={t("revenue.presets.label")}>
      {PERIOD_PRESETS.map((id) => (
        <button
          key={id}
          type="button"
          className={id === value ? "btn primary" : "btn"}
          aria-pressed={id === value}
          onClick={() => onChange(id)}
        >
          {periodPresetLabel(id, t)}
        </button>
      ))}
    </div>
  );
}
