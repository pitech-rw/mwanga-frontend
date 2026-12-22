"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useT } from "../misc/locale";
import { niceTicks } from "./scale";
import { useElementWidth } from "./use-element-width";

export type TrendPoint = {
  key: string;
  /** Short label under the axis ("3 Dec", "14"). */
  axisLabel: string;
  /** Full label for the tooltip and the table ("Tue 3 Dec 2026", "14:00–15:00"). */
  label: string;
  value: number;
};

type TrendChartProps = {
  title: string;
  description?: string;
  points: TrendPoint[];
  /** Tooltip, table and screen-reader values. */
  formatValue: (value: number) => string;
  /** Axis ticks (compact); defaults to `formatValue`. */
  formatTick?: (value: number) => string;
  keyHeader: string;
  valueHeader: string;
  /** Whole-number data (counts): no fractional ticks. */
  integer?: boolean;
  /** Data for a new period is loading: hold this render, dimmed. */
  refreshing?: boolean;
  emptyText?: string;
};

/** Up to this many points draw as columns; more draw as a line over a light wash. */
const MAX_COLUMNS = 62;
const PLOT_HEIGHT = 168;
const TOP = 8;
const AXIS_BAND = 24;
const LEFT = 56;
const RIGHT = 8;
const MAX_BAR = 24;

/** A column grown from the baseline with a 4px rounded data end (square at the baseline). */
function columnPath(x: number, base: number, end: number, width: number): string {
  const height = Math.abs(base - end);
  const r = Math.min(4, width / 2, height);
  const dir = end < base ? 1 : -1;
  return [
    `M${x},${base}`,
    `V${end + dir * r}`,
    `Q${x},${end} ${x + r},${end}`,
    `H${x + width - r}`,
    `Q${x + width},${end} ${x + width},${end + dir * r}`,
    `V${base}`,
    "Z",
  ].join(" ");
}

/**
 * One series over an ordered axis (days, hours): columns for short ranges, a line for long ones. One hue
 * (the accent), hairline grid, a tooltip on hover and keyboard focus (arrow keys), and a table view.
 */
export function TrendChart({
  title,
  description,
  points,
  formatValue,
  formatTick = formatValue,
  keyHeader,
  valueHeader,
  integer = false,
  refreshing = false,
  emptyText,
}: TrendChartProps) {
  const t = useT();
  const titleId = useId();
  const [plotRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const n = points.length;
  const values = points.map((point) => point.value);
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values), 4, integer);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const plotWidth = Math.max(0, width - LEFT - RIGHT);
  const y = (value: number) => TOP + ((hi - value) / (hi - lo || 1)) * PLOT_HEIGHT;
  const baseline = y(0);
  const columns = n <= MAX_COLUMNS;
  const slot = n > 0 ? plotWidth / n : 0;
  const x = (index: number) =>
    columns ? LEFT + slot * (index + 0.5) : LEFT + (n > 1 ? (plotWidth * index) / (n - 1) : plotWidth / 2);
  const barWidth = Math.max(1, Math.min(MAX_BAR, slot - 2));
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotWidth / 56))));
  const allZero = values.every((value) => value === 0);
  const activePoint = active != null && active < n ? points[active] : null;

  const indexAt = (clientX: number, element: HTMLElement) => {
    const offset = clientX - element.getBoundingClientRect().left - LEFT;
    const raw = columns ? Math.floor(offset / (slot || 1)) : Math.round(offset / (n > 1 ? plotWidth / (n - 1) : 1));
    return Math.max(0, Math.min(n - 1, raw));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (n === 0) {
      return;
    }
    setFromKeyboard(false);
    setActive(indexAt(event.clientX, event.currentTarget));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (n === 0) {
      return;
    }
    const current = active ?? n - 1;
    const next =
      event.key === "ArrowRight" ? Math.min(n - 1, current + 1)
      : event.key === "ArrowLeft" ? Math.max(0, current - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? n - 1
      : null;
    if (event.key === "Escape") {
      setActive(null);
      return;
    }
    if (next != null) {
      event.preventDefault();
      setFromKeyboard(true);
      setActive(next);
    }
  };

  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"}${x(index)},${y(point.value)}`).join(" ");
  const areaPath = n > 1 ? `${linePath} L${x(n - 1)},${baseline} L${x(0)},${baseline} Z` : "";
  const tooltipLeft = activePoint ? Math.min(Math.max(x(active!), 70), Math.max(70, width - 70)) : 0;
  const tooltipTop = activePoint ? Math.max(0, y(Math.max(0, activePoint.value)) - 8) : 0;

  return (
    <figure className={`card panel chart${refreshing ? " chart--refreshing" : ""}`} aria-busy={refreshing || undefined}>
      <figcaption className="chart-head">
        <h3 id={titleId}>{title}</h3>
        {description ? <p>{description}</p> : null}
      </figcaption>

      <div
        ref={plotRef}
        className="chart-plot"
        style={{ height: TOP + PLOT_HEIGHT + AXIS_BAND }}
        role="group"
        aria-roledescription={t("chart.roleDescription")}
        aria-labelledby={titleId}
        aria-describedby={`${titleId}-hint`}
        tabIndex={n > 0 ? 0 : -1}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKeyDown}
        onFocus={() => {
          setFromKeyboard(true);
          setActive((current) => current ?? (n > 0 ? n - 1 : null));
        }}
        onBlur={() => setActive(null)}
      >
        <span id={`${titleId}-hint`} className="sr-only">
          {t("chart.keyboardHint")}
        </span>
        {width > 0 ? (
          <svg width={width} height={TOP + PLOT_HEIGHT + AXIS_BAND} aria-hidden="true" className="chart-svg">
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={LEFT}
                  x2={width - RIGHT}
                  y1={y(tick)}
                  y2={y(tick)}
                  className={tick === 0 ? "chart-baseline" : "chart-grid"}
                />
                <text x={LEFT - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="chart-tick">
                  {formatTick(tick)}
                </text>
              </g>
            ))}

            {columns
              ? points.map((point, index) =>
                  point.value === 0 ? null : (
                    <path
                      key={point.key}
                      d={columnPath(x(index) - barWidth / 2, baseline, y(point.value), barWidth)}
                      className={active != null && active !== index ? "chart-mark chart-mark--dim" : "chart-mark"}
                    />
                  ),
                )
              : (
                  <>
                    {areaPath ? <path d={areaPath} className="chart-area" /> : null}
                    <path d={linePath} className="chart-line" />
                  </>
                )}

            {!columns && activePoint ? (
              <>
                <line x1={x(active!)} x2={x(active!)} y1={TOP} y2={TOP + PLOT_HEIGHT} className="chart-crosshair" />
                <circle cx={x(active!)} cy={y(activePoint.value)} r={4} className="chart-dot" />
              </>
            ) : null}

            {points.map((point, index) =>
              index % labelEvery === 0 ? (
                <text key={point.key} x={x(index)} y={TOP + PLOT_HEIGHT + 16} textAnchor="middle" className="chart-tick">
                  {point.axisLabel}
                </text>
              ) : null,
            )}
          </svg>
        ) : null}

        {allZero && emptyText ? <p className="chart-empty">{emptyText}</p> : null}

        {activePoint ? (
          <div className="chart-tooltip" style={{ left: tooltipLeft, top: tooltipTop }} aria-hidden="true">
            <strong>{formatValue(activePoint.value)}</strong>
            <span>{activePoint.label}</span>
          </div>
        ) : null}
        <p className="sr-only" aria-live="polite">
          {activePoint && fromKeyboard ? `${activePoint.label}: ${formatValue(activePoint.value)}` : ""}
        </p>
      </div>

      <details className="chart-table">
        <summary>{t("chart.showTable")}</summary>
        <div className="chart-table-scroll">
          <table>
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">{keyHeader}</th>
                <th scope="col" className="right">
                  {valueHeader}
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.key}>
                  <th scope="row">{point.label}</th>
                  <td className="right tabular">{formatValue(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
