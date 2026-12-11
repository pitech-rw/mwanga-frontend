export type RiderListRow = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  ownerId?: number | null;
};

export function riderListOptionLine(user: RiderListRow): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  const label = name ? `${name}` : ``;
  const contact = user.email ?? user.phone ?? "";
  const assigned =
    user.ownerId != null ? ` · fleet owner #${user.ownerId}` : "";
  return contact ? `${user.id} · ${label} · ${contact}${assigned}` : `${user.id} · ${label}${assigned}`;
}

export function riderListSearchHaystack(user: RiderListRow): string {
  return [
    user.firstName,
    user.lastName,
    user.email,
    user.phone ?? "",
    user.ownerId != null ? String(user.ownerId) : "",
    String(user.id),
  ]
    .join(" ")
    .toLowerCase();
}
/**
 * Registered riders for pickers: the Riders directory (`GET /users/riders`), which also lists owners who ride
 * their own fleet's bikes (`ownerOperator: true`). Owner rows of the directory (`directoryKind: "owner"`) are
 * dropped.
 */
export const RIDER_DIRECTORY_PATH = "/users/riders";

export type RiderDirectoryFields = {
  ownerId?: number | null;
  ownerOperator?: boolean;
  fleetOwner?: { id?: number; name?: string } | null;
};

export function riderDirectoryRows<T>(data: unknown): T[] {
  if (!Array.isArray(data)) {
    return [];
  }
  return data.filter(
    (row): row is T =>
      row !== null && typeof row === "object" && (row as { directoryKind?: unknown }).directoryKind === "rider",
  );
}

/** True for an owner listed as a rider of their own fleet. */
export function isOwnerRider(row: RiderDirectoryFields): boolean {
  return row.ownerOperator === true;
}

/**
 * Fleet (Owner id) a directory rider rides for. Owner accounts never carry `ownerId`; an owner who rides belongs
 * to their own fleet, given as `fleetOwner`.
 */
export function riderFleetOwnerId(row: RiderDirectoryFields): number | null {
  const fleetId = row.fleetOwner?.id;
  if (typeof fleetId === "number") {
    return fleetId;
  }
  return typeof row.ownerId === "number" ? row.ownerId : null;
}
