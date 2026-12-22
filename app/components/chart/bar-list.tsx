"use client";

import { useLocale } from "../misc/locale";

export type BarListItem = {
  key: string;
  label: string;
  value: number;
  /** The one figure printed at the bar's end (count or amount). */
  display: string;
  /** Secondary text under the label. */
  note?: string;
};

type BarListProps = {
  /** Accessible name of the list (the card's heading). */
  label: string;
  items: BarListItem[];
  /** The whole the bars are shares of; defaults to the sum of the values. */
  total?: number;
};

/**
 * One whole split into named parts, kept in their natural order: a name, a bar and a figure per row. One
 * hue; each bar's length is the part's share of the whole (also given to screen readers and on hover).
 */
export function BarList({ label, items, total }: BarListProps) {
  const { locale } = useLocale();
  const whole = total ?? items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });

  return (
    <ul className="dash-bars" aria-label={label}>
      {items.map((item) => {
        const share = whole > 0 ? Math.max(0, item.value) / whole : 0;
        return (
          <li key={item.key} className="dash-bar-row" title={`${item.label}: ${item.display} (${percent.format(share)})`}>
            <span className="dash-bar-label">
              {item.label}
              {item.note ? <small>{item.note}</small> : null}
            </span>
            <span className="track" aria-hidden="true">
              <span style={{ width: `${share * 100}%` }} />
            </span>
            <strong>
              {item.display}
              <span className="sr-only"> ({percent.format(share)})</span>
            </strong>
          </li>
        );
      })}
    </ul>
  );
}
