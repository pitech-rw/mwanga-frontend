"use client";

import { useT } from "@/app/components/misc/locale";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { authFetch } from "@/lib/auth";
import {
  isOwnerRider,
  RIDER_DIRECTORY_PATH,
  riderDirectoryRows,
  riderFleetOwnerId,
  type RiderDirectoryFields,
} from "@/lib/rider-list-format";
import { Modal } from "./modal";

export type BikeRiderAttachTarget = {
  id: number;
  plateNumber?: string;
  serialNumber?: string;
  currentUserId?: number | null;
  hasBatteryInstalled?: boolean;
  /** Fleet owner of the bike: only that owner's riders may ride it. */
  ownerId?: number | null;
};

type UserListRow = RiderDirectoryFields & {
  id: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  type?: string;
  isActive?: boolean;
  ownerId?: number | null;
};

type BikeListRow = {
  id: number;
  plateNumber?: string;
  userId?: number | null;
};

type AttachBikeRiderModalProps = {
  open: boolean;
  bike: BikeRiderAttachTarget | null;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (message: string) => void;
};

function bikeHeading(bike: BikeRiderAttachTarget): string {
  if (typeof bike.plateNumber === "string" && bike.plateNumber.trim()) {
    return bike.plateNumber;
  }
  if (typeof bike.serialNumber === "string" && bike.serialNumber.trim()) {
    return bike.serialNumber;
  }
  return `Bike #${bike.id}`;
}

/** `ownerTag` marks an owner who rides their own fleet. */
function riderOptionLabel(user: UserListRow, otherBikePlate?: string, ownerTag?: string): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  const uname = typeof user.username === "string" ? user.username : "";
  const email = typeof user.email === "string" ? user.email : "";
  const active =
    user.isActive === false ? "inactive" : user.isActive === true ? "" : "";
  const bikeHint = otherBikePlate ? ` · on ${otherBikePlate} (will be moved)` : "";

  const main = name && uname ? `${name} (@${uname})` : name || (uname ? `@${uname}` : `User #${user.id}`);
  const tail = [email, active].filter(Boolean).join(" · ");

  const owner = ownerTag && isOwnerRider(user) ? ` · ${ownerTag}` : "";
  return tail ? `${main} — ${tail}${owner}${bikeHint}` : `${main}${owner}${bikeHint}`;
}

export function AttachBikeRiderModal({
  open,
  bike,
  onClose,
  onSaved,
  onError,
}: AttachBikeRiderModalProps) {
  const t = useT();
  const [users, setUsers] = useState<UserListRow[]>([]);
  const [bikes, setBikes] = useState<BikeListRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !bike) {
      return;
    }

    let active = true;

    const load = async () => {
      if (active) {
        setLoadingUsers(true);
      }
      try {
        const [response, bikesResponse] = await Promise.all([
          authFetch(RIDER_DIRECTORY_PATH),
          authFetch("/bikes"),
        ]);

        if (!response.ok || !bikesResponse.ok) {
          if (active) {
            setUsers([]);
            setBikes([]);
            setError(await userMessageFromResponse("load", response.ok ? bikesResponse : response));
          }
          return;
        }

        const data = (await response.json()) as unknown;
        const bikeData = (await bikesResponse.json()) as unknown;

        if (!active) {
          return;
        }

        setUsers(riderDirectoryRows<UserListRow>(data));
        setBikes(Array.isArray(bikeData) ? (bikeData as BikeListRow[]) : []);
      } catch {
        if (active) {
          setUsers([]);
          setBikes([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingUsers(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [open, bike]);

  /** Plate of the other bike each rider is on (a rider rides one bike at a time). */
  const otherBikePlateByRider = useMemo(() => {
    const map = new Map<number, string>();
    for (const row of bikes) {
      if (typeof row.userId === "number" && row.id !== bike?.id) {
        map.set(row.userId, row.plateNumber || `Bike #${row.id}`);
      }
    }
    return map;
  }, [bike, bikes]);

  // Active riders of this bike's fleet owner, free riders first; the current rider is left out.
  const eligibleUsers = useMemo(
    () =>
      users
        .filter(
          (user) =>
            user.isActive !== false &&
            user.id !== bike?.currentUserId &&
            (bike?.ownerId == null || riderFleetOwnerId(user) === bike.ownerId),
        )
        .sort((a, b) => {
          const aMoves = otherBikePlateByRider.has(a.id) ? 1 : 0;
          const bMoves = otherBikePlateByRider.has(b.id) ? 1 : 0;
          if (aMoves !== bMoves) {
            return aMoves - bMoves;
          }
          return riderOptionLabel(a).localeCompare(riderOptionLabel(b), undefined, { sensitivity: "base" });
        }),
    [bike, otherBikePlateByRider, users],
  );

  const needle = query.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    if (!needle) {
      return eligibleUsers;
    }

    return eligibleUsers.filter((user) => {
      const haystack = [
        String(user.id),
        user.username ?? "",
        user.firstName ?? "",
        user.lastName ?? "",
        user.email ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [needle, eligibleUsers]);

  const selectedUser = useMemo(
    () => (selectedId != null ? eligibleUsers.find((u) => u.id === selectedId) : undefined),
    [eligibleUsers, selectedId],
  );

  if (!bike) {
    return null;
  }

  const submit = async (event: FormEvent, userId: number | null) => {
    event.preventDefault();

    if (userId !== null) {
      if (!bike.hasBatteryInstalled) {
        setError(t("modals.assignRiderBike.errorNoBattery"));
        return;
      }
      const sameAsCurrent = bike.currentUserId != null && bike.currentUserId === userId;
      if (sameAsCurrent) {
        setError(t("modals.assignRiderBike.errorAssigned"));
        return;
      }
    } else if (bike.currentUserId == null) {
      setError("This bike has no rider to clear.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await authFetch(`/bikes/${bike.id}`, {
        method: "PATCH",
        body: JSON.stringify({ userId }),
      });

      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
        return;
      }

      onSaved?.();
      onClose();
    } catch {
      const message = userMessageForNetwork("create");
      setError(message);
      onError?.(message);
    } finally {
      setSaving(false);
    }
  };

  const formId = "attach-bike-rider-form";

  return (
    <Modal
      open={open}
      variant="panel"
      title="Assign rider"
      description={`Attach a rider to ${bikeHeading(bike)}. Lists active riders of this bike's fleet owner. A rider rides one bike at a time: picking one already on another bike moves them here.`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            className="btn"
            disabled={saving || loadingUsers || bike.currentUserId == null}
            onClick={(e) => submit(e, null)}
          >
            Clear rider
          </button>
          <button
            type="submit"
            form={formId}
            className="btn primary"
            disabled={
              saving || loadingUsers || selectedId == null || !bike.hasBatteryInstalled
            }
          >
            {saving ? "Saving…" : "Assign rider"}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={(e) => submit(e, selectedId)}>
        {error ? (
          <div className="login-error" role="alert">
            {error}
          </div>
        ) : null}

        <label className="field">
          <span>Find rider</span>
          <input
            type="search"
            value={query}
            disabled={loadingUsers || saving}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ID, name, username, or email…"
            autoComplete="off"
            aria-label="Search users"
          />
        </label>

        {loadingUsers ? (
          <p className="sub">Loading users…</p>
        ) : (
          <label className="field">
            <span>Rider ({filteredUsers.length} shown)</span>
            <select
              value={selectedId != null ? String(selectedId) : ""}
              disabled={saving || filteredUsers.length === 0}
              onChange={(event) => {
                const value = event.target.value;
                setSelectedId(value === "" ? null : Number(value));
              }}
              size={Math.min(8, Math.max(4, filteredUsers.length || 4))}
              className="station-picker"
              aria-label="Select rider"
            >
              <option value="">{filteredUsers.length === 0 ? "No matches" : "Choose…"}</option>
              {filteredUsers.map((user) => (
                <option key={user.id} value={String(user.id)}>
                  {user.id} · {riderOptionLabel(user, otherBikePlateByRider.get(user.id), t("modals.picker.ownerRiderTag"))}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedUser ? (
          <p className="sub">
            Selected: <strong>
              {riderOptionLabel(selectedUser, otherBikePlateByRider.get(selectedUser.id), t("modals.picker.ownerRiderTag"))}
            </strong>
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
