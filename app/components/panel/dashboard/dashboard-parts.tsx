"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { DATA_CHANGED_EVENT } from "@/lib/auth";
import { dashboardPath, type DashboardTab } from "@/lib/dashboard";
import { fetchPeriodReport } from "@/lib/period-report";
import type { PeriodPreset } from "@/lib/periods";
import { IconTriangleAlert } from "../../icons/icon-set";
import { useLocale } from "../../misc/locale";
import { PeriodComparison } from "../../misc/period-presets";

/** How often an open, visible dashboard reloads its figures (the state-now block goes stale). */
const REFRESH_MS = 60_000;

type Loaded<T> = { key: string; report: T | null; previous: T | null; error: string | null };

/**
 * Loads a tab's report for a period, and the period it is compared with (without the state-now block).
 * While another period loads, the last report stays on screen (`refreshing`), so nothing jumps. Reloads
 * every minute while the page is visible, when it becomes visible again, and after any write here.
 */
export function useDashboardReport<T>(
  tab: DashboardTab,
  preset: PeriodPreset,
  parse: (data: unknown) => T,
  onForbidden?: () => void,
) {
  const key = `${tab}:${preset}`;
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await fetchPeriodReport(
        preset,
        (range) => dashboardPath(tab, range),
        parse,
        (range) => dashboardPath(tab, range, false),
      );
      if (!active) {
        return;
      }
      if (result.kind === "forbidden") {
        onForbidden?.();
      } else if (result.kind === "error") {
        // Keep showing what loaded last for this period; say why it is not current.
        setLoaded((current) => ({
          key,
          report: current?.key === key ? current.report : null,
          previous: current?.key === key ? current.previous : null,
          error: result.error,
        }));
      } else {
        setLoaded({ key, report: result.current, previous: result.previous, error: null });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [key, tab, preset, parse, onForbidden, tick]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setTick((value) => value + 1);
      }
    };
    const interval = window.setInterval(refresh, REFRESH_MS);
    window.addEventListener(DATA_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener(DATA_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const fresh = loaded?.key === key;
  return {
    report: loaded?.report ?? null,
    /** Only for the period shown, so a comparison never mixes two periods. */
    previous: fresh ? loaded.previous : null,
    error: fresh ? loaded.error : null,
    refreshing: loaded != null && !fresh,
  };
}

/** Number, money, percent and date formatting in the viewer's locale. */
export function useDashboardFormat(currency = "USD") {
  const { locale } = useLocale();
  return useMemo(() => {
    const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
    const moneyFormat = new Intl.NumberFormat(locale, { style: "currency", currency });
    const moneyCompact = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
    const dayLong = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const dayShort = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
    const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
    const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
    /** `YYYY-MM-DD` (a calendar day, already in the viewer's zone) as a UTC date, so it never shifts. */
    const calendarDay = (iso: string) => {
      const [year, month, day] = iso.split("-").map(Number);
      return year && month && day ? new Date(Date.UTC(year, month - 1, day)) : null;
    };
    const decimal = (value: number, digits = 1) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
    return {
      count: (value: number) => whole.format(value),
      /** Axis ticks: 1,200 in full, 12K compact. */
      tick: (value: number) => (Math.abs(value) >= 10_000 ? compact.format(value) : whole.format(value)),
      decimal,
      maybe: (value: number | null, format: (n: number) => string) => (value == null ? "—" : format(value)),
      percent: (ratio: number, digits = 1) =>
        new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: digits }).format(ratio),
      money: (amount: number) => moneyFormat.format(amount),
      moneyTick: (amount: number) => (Math.abs(amount) >= 10_000 ? moneyCompact.format(amount) : moneyFormat.format(amount)),
      dayShort: (iso: string) => {
        const date = calendarDay(iso);
        return date ? dayShort.format(date) : iso;
      },
      dayLong: (iso: string) => {
        const date = calendarDay(iso);
        return date ? dayLong.format(date) : iso;
      },
      date: (iso: string) => {
        const date = calendarDay(iso);
        return date ? dateFormat.format(date) : iso;
      },
      dateTime: (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : "—"),
      time: (iso: string) => (iso ? time.format(new Date(iso)) : ""),
    };
  }, [currency, locale]);
}

export type DashboardFormat = ReturnType<typeof useDashboardFormat>;

type KpiProps = {
  label: string;
  value: string;
  /** Secondary line: what the figure is made of, or a definition. */
  note?: ReactNode;
  comparison?: {
    preset: PeriodPreset;
    current: number;
    previous: number | null | undefined;
    format: (value: number) => string;
  };
  href?: string;
  /** The one headline figure of a tab (larger, spans two columns). */
  hero?: boolean;
};

/** A stat tile: label, value, optional comparison with the period before and a note. */
export function Kpi({ label, value, note, comparison, href, hero }: KpiProps) {
  const className = `card stat dash-kpi${hero ? " dash-kpi--hero" : ""}${href ? " stat-link" : ""}`;
  const body = (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
      {comparison ? <PeriodComparison {...comparison} /> : null}
      {note ? <small className="dash-kpi-note">{note}</small> : null}
    </>
  );
  return href ? (
    <Link className={className} href={href}>
      {body}
    </Link>
  ) : (
    <article className={className}>{body}</article>
  );
}

export type AttentionEntry = {
  key: string;
  /** How many need a look; 0 hides the entry. */
  count: number;
  label: string;
  /** `danger` for books that disagree; `warning` for operations to follow up. */
  tone?: "warning" | "danger";
  /** The follow-up list, shown on demand. */
  detail?: ReactNode;
  href?: string;
  hrefLabel?: string;
};

/** Exception-first list: only what needs a look, each with its count and the list behind it. */
export function AttentionList({ title, entries, allClear }: { title: string; entries: AttentionEntry[]; allClear: string }) {
  const { t, locale } = useLocale();
  const shown = entries.filter((entry) => entry.count > 0);
  const count = new Intl.NumberFormat(locale);
  return (
    <section className="card panel dash-attention" aria-label={title}>
      <div className="panel-head">
        <h3>{title}</h3>
      </div>
      {shown.length === 0 ? (
        <p className="dash-all-clear">
          <span aria-hidden="true">✓</span> {allClear}
        </p>
      ) : (
        <ul>
          {shown.map((entry) => (
            <li key={entry.key} className={`dash-attention-item dash-attention-item--${entry.tone ?? "warning"}`}>
              <div className="dash-attention-line">
                <IconTriangleAlert size={16} aria-hidden="true" />
                <strong>{count.format(entry.count)}</strong>
                <span className="grow">{entry.label}</span>
                {entry.href ? (
                  <Link href={entry.href} className="dash-attention-link">
                    {entry.hrefLabel ?? t("dashboard.open")}
                  </Link>
                ) : null}
              </div>
              {entry.detail ? (
                <details className="dash-attention-detail">
                  <summary>{t("dashboard.showList")}</summary>
                  {entry.detail}
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A titled card holding one group of figures. */
export function DashSection({ title, caption, children, wide }: { title: string; caption?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`card panel dash-section${wide ? " dash-section--wide" : ""}`} aria-label={title}>
      <div className="panel-head">
        <h3>{title}</h3>
      </div>
      {caption ? <p className="dash-caption">{caption}</p> : null}
      {children}
    </section>
  );
}

/** "Capped at 50, of 242" under a follow-up list that does not show every row. */
export function CappedNote({ shown, total }: { shown: number; total: number }) {
  const { t, locale } = useLocale();
  if (total <= shown) {
    return null;
  }
  const count = new Intl.NumberFormat(locale);
  return <p className="dash-caption">{t("dashboard.capped", { shown: count.format(shown), total: count.format(total) })}</p>;
}

export type MiniColumn<T> = {
  key: string;
  header: string;
  align?: "right";
  render: (row: T) => ReactNode;
};

/** A plain table for a short follow-up list (at most `listLimit` rows). */
export function MiniTable<T>({ caption, rows, rowKey, columns }: {
  caption: string;
  rows: T[];
  rowKey: (row: T) => string | number;
  columns: MiniColumn<T>[];
}) {
  return (
    <div className="dash-table-scroll">
      <table className="dash-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.align === "right" ? "right" : undefined}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.key} className={column.align === "right" ? "right tabular" : undefined}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** First load (nothing to show yet) or an error with nothing loaded. */
export function TabPlaceholder({ error }: { error: string | null }) {
  const { t } = useLocale();
  return error ? (
    <p className="resource-error" role="alert">
      {error}
    </p>
  ) : (
    <p className="dash-loading" aria-busy="true">
      {t("dashboard.loading")}
    </p>
  );
}

/** "Now · updated 14:05": heads the state-now part of a tab. */
export function NowHeading({ generatedAt, format }: { generatedAt: string; format: DashboardFormat }) {
  const { t } = useLocale();
  return (
    <div className="dash-now-head">
      <h2>{t("dashboard.now")}</h2>
      <span>{t("dashboard.updatedAt", { time: format.time(generatedAt) })}</span>
    </div>
  );
}
