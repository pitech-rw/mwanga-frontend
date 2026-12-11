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
};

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
}: SwapperMultiPickerProps) {
  const t = useT();
  const [search, setSearch] = useState("");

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
                      <span>{formatSwapperUserLine(user)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </>
  );
}