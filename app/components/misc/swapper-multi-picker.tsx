"use client";

import { useMemo, useState } from "react";
import { RECENT_PICKER_LIMIT, recentPickerOptionsMany } from "../../../lib/recent-picker";
import { formatSwapperUserLine } from "../../../lib/swapper-user-line";
import { useT } from "./locale";

export type SwapperPickerRow = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  createdAt?: string | null;
  stationId?: number | null;
  assignedStation?: { id: number; name: string; code: string } | null;
};

type SwapperMultiPickerProps = {
  swappers: SwapperPickerRow[];
  selectedIds: ReadonlySet<number>;
  onSelectedIdsChange: (next: Set<number>) => void;
  disabled?: boolean;
  loading?: boolean;
  /** Station being edited; `null` for a station not created yet. Swappers assigned anywhere else are flagged. */
  currentStationId?: number | null;
  /** When given, the warning about moving swappers carries a checkbox the caller can require before saving. */
  moveConfirmed?: boolean;
  onMoveConfirmedChange?: (confirmed: boolean) => void;
};

/** The station a swapper works at, when it is not `currentStationId`. */
export function otherAssignedStation(
  user: SwapperPickerRow,
  currentStationId: number | null,
): { id: number; code: string; name: string } | null {
  const stationId = user.assignedStation?.id ?? user.stationId ?? null;
  if (stationId == null || stationId === currentStationId) {
    return null;
  }
  return user.assignedStation ?? { id: stationId, code: `#${stationId}`, name: "" };
}

/** Selected swappers that already work at another station (and would be moved on save). */
export function selectedSwappersAssignedElsewhere(
  swappers: readonly SwapperPickerRow[],
  selectedIds: ReadonlySet<number>,
  currentStationId: number | null,
): SwapperPickerRow[] {
  return swappers.filter(
    (user) => selectedIds.has(user.id) && otherAssignedStation(user, currentStationId) !== null,
  );
}

function stationText(station: { code: string; name: string }): string {
  return station.name ? `${station.code} — ${station.name}` : station.code;
}

function swapperName(user: SwapperPickerRow): string {
  return [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || `@${user.username}`;
}

function swapperSearchHaystack(user: SwapperPickerRow): string {
  return [
    user.username,
    user.firstName,
    user.lastName,
    user.email,
    user.phone ?? "",
    user.assignedStation?.code ?? "",
    user.assignedStation?.name ?? "",
    String(user.id),
  ]
    .join(" ")
    .toLowerCase();
}

export function SwapperMultiPicker({
  swappers,
  selectedIds,
  onSelectedIdsChange,
  disabled = false,
  loading = false,
  currentStationId = null,
  moveConfirmed = false,
  onMoveConfirmedChange,
}: SwapperMultiPickerProps) {
  const t = useT();
  const [search, setSearch] = useState("");
  const movingSwappers = useMemo(
    () => selectedSwappersAssignedElsewhere(swappers, selectedIds, currentStationId),
    [currentStationId, selectedIds, swappers],
  );

  const filteredSwappers = useMemo(
    () =>
      recentPickerOptionsMany(
        swappers,
        search,
        selectedIds,
        (user, needle) => swapperSearchHaystack(user).includes(needle),
        true,
      ),
    [search, selectedIds, swappers],
  );

  const toggleId = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onSelectedIdsChange(next);
  };

  return (
    <>
      <label className="field">
        <span>
          {t("modals.picker.findSwapper")}
          <span className="sub"> {t("modals.picker.recentSearchHint", { limit: RECENT_PICKER_LIMIT })}</span>
        </span>
        <input
          type="search"
          value={search}
          disabled={loading || disabled}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("modals.picker.searchSwapperFull")}
          autoComplete="off"
          aria-label={t("modals.picker.searchSwapperFull")}
        />
      </label>

      {loading ? (
        <p className="sub">{t("modals.picker.loadingSwappers")}</p>
      ) : (
        <div className="field swapper-multi-picker-field" aria-labelledby="swapper-multi-picker-heading">
          <span id="swapper-multi-picker-heading">
            {t("modals.assignSwapper.executivesField")} ({t("modals.picker.shownCount", { count: filteredSwappers.length })}
            {!search.trim() ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT }) : ""})
            {" · "}
            {t("modals.assignSwapper.selectedCount", { count: selectedIds.size })}
          </span>
          {filteredSwappers.length === 0 ? (
            <p className="sub">{t("common.noMatches")}</p>
          ) : (
            <ul className="swapper-multi-picker-list" role="group" aria-label={t("modals.assignSwapper.executivesField")}>
              {filteredSwappers.map((user) => {
                const checked = selectedIds.has(user.id);
                const inputId = `swapper-pick-${user.id}`;
                const elsewhere = otherAssignedStation(user, currentStationId);
                return (
                  <li key={user.id}>
                    <label className="swapper-multi-picker-row" htmlFor={inputId}>
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleId(user.id)}
                      />
                      <span>
                        {formatSwapperUserLine(user)}
                        {elsewhere ? (
                          <span className="swapper-multi-picker-elsewhere">
                            {t("modals.assignSwapper.assignedTo", { station: stationText(elsewhere) })}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {!loading && movingSwappers.length > 0 ? (
        <div className="swapper-move-warning" role="alert">
          <strong>{t("modals.assignSwapper.moveWarningTitle", { count: movingSwappers.length })}</strong>
          <ul>
            {movingSwappers.map((user) => {
              const station = otherAssignedStation(user, currentStationId);
              return (
                <li key={user.id}>
                  {t("modals.assignSwapper.moveWarningLine", {
                    name: swapperName(user),
                    station: station ? stationText(station) : "",
                  })}
                </li>
              );
            })}
          </ul>
          {onMoveConfirmedChange ? (
            <label className="swapper-move-confirm">
              <input
                type="checkbox"
                checked={moveConfirmed}
                disabled={disabled}
                onChange={(event) => onMoveConfirmedChange(event.target.checked)}
              />
              <span>{t("modals.assignSwapper.moveConfirm")}</span>
            </label>
          ) : (
            <p>{t("modals.assignSwapper.moveWarningHint")}</p>
          )}
        </div>
      ) : null}
    </>
  );
}