/** Select-filter value for bikes with no fleet owner (warehouse stock). */
export const BIKE_FLEET_OWNER_UNASSIGNED = "__unassigned__";

export function bikeFleetOwnerFilterKey(row: Record<string, unknown>): string {
  if (row.ownerId == null) {
    return BIKE_FLEET_OWNER_UNASSIGNED;
  }
  return String(row.ownerId);
}

export function bikeFleetOwnerDisplayLabel(row: Record<string, unknown>, unassignedLabel: string): string {
  const owner = row.owner;
  if (owner && typeof owner === "object") {
    const o = owner as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.trim() : "";
    if (name) {
      return name;
    }
  }
  if (row.ownerId != null) {
    return `Owner #${row.ownerId}`;
  }
  return unassignedLabel;
}

export function bikeFleetOwnerFilterOptionLabel(row: Record<string, unknown>, unassignedLabel: string): string {
  const key = bikeFleetOwnerFilterKey(row);
  if (key === BIKE_FLEET_OWNER_UNASSIGNED) {
    return unassignedLabel;
  }

  const owner = row.owner;
  if (owner && typeof owner === "object") {
    const o = owner as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.trim() : "";
    if (name && row.ownerId != null) {
      return `${name} (#${row.ownerId})`;
    }
    if (name) {
      return name;
    }
  }

  return `Owner #${key}`;
}

export function bikeFleetOwnerSearchHaystack(row: Record<string, unknown>): string {
  const parts: string[] = [];

  if (row.ownerId != null) {
    parts.push(String(row.ownerId));
  }

  const owner = row.owner;
  if (owner && typeof owner === "object") {
    const o = owner as Record<string, unknown>;
    for (const key of ["name", "email", "phone"] as const) {
      const value = o[key];
      if (typeof value === "string" && value.trim()) {
        parts.push(value.trim());
      }
    }
  }

  return parts.join(" ").toLowerCase();
}