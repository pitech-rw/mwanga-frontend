"use client";

import type { MessageKey, TranslateFn } from "@/lib/i18n/translate";
import { PERIOD_PRESETS, type PeriodPreset } from "@/lib/periods";
import { useLocale, useT } from "./locale";

export type { PeriodPreset } from "@/lib/periods";

const LABEL_KEYS = {
  today: "period.today",
  yesterday: "period.yesterday",
  week: "period.week",
  month: "period.month",
  lastMonth: "period.lastMonth",
  all: "period.all",
} as const satisfies Record<PeriodPreset, MessageKey>;

const COMPARISON_KEYS = {
  today: "period.compare.today",
  yesterday: "period.compare.yesterday",
  week: "period.compare.week",
  month: "period.compare.month",
  lastMonth: "period.compare.lastMonth",
} as const satisfies Record<Exclude<PeriodPreset, "all">, MessageKey>;

export function periodPresetLabel(preset: PeriodPreset, t: TranslateFn): string {
  return t(LABEL_KEYS[preset]);
}

/** Today · Yesterday · This week · This month · Last month · All time (see `lib/periods`). */
export function PeriodPresets({ value, onChange }: { value: PeriodPreset; onChange: (preset: PeriodPreset) => void }) {
  const t = useT();
  return (
    <div className="revenue-presets" role="group" aria-label={t("period.label")}>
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

type PeriodComparisonProps = {
  preset: PeriodPreset;
  current: number;
  /** The same figure for the period compared with; `null` while unknown. */
  previous: number | null | undefined;
  format: (value: number) => string;
};

/**
 * The line under a figure, e.g. "Same time yesterday: $40.10 · ▲ 12%". The change is only shown
 * against a positive earlier figure; nothing is shown for all time.
 */
export function PeriodComparison({ preset, current, previous, format }: PeriodComparisonProps) {
  const { t, locale } = useLocale();
  if (preset === "all" || previous == null) {
    return null;
  }

  const ratio = previous > 0 && current !== previous ? (current - previous) / previous : null;
  const up = ratio != null && ratio > 0;
  const change =
    ratio == null
      ? null
      : new Intl.NumberFormat(locale, {
          style: "percent",
          maximumFractionDigits: Math.abs(ratio) < 0.1 ? 1 : 0,
        }).format(Math.abs(ratio));

  return (
    <small className="stat-compare">
      {t(COMPARISON_KEYS[preset], { value: format(previous) })}
      {change ? (
        <>
          {" · "}
          <span className={up ? "stat-compare-up" : "stat-compare-down"}>
            <span aria-hidden="true">{up ? "▲" : "▼"} </span>
            <span className="sr-only">{t(up ? "period.up" : "period.down")} </span>
            {change}
          </span>
        </>
      ) : null}
    </small>
  );
}
