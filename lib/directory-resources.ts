import { walletUserLabel } from "./wallet-row-helpers";

export type DirectoryResourcesTarget =
  | { kind: "rider"; userId: number; label: string }
  | { kind: "owner"; ownerId: number; label: string };

export function directoryResourcesTargetFromRow(
  row: Record<string, unknown>,
): DirectoryResourcesTarget | null {
  const kind =
    row.directoryKind === "owner" || row.directoryKind === "rider"
      ? row.directoryKind
      : row.username == null && row.firstName == null && typeof row.name === "string"
        ? ("owner" as const)
        : row.username != null || row.firstName != null || row.lastName != null
          ? ("rider" as const)
          : null;

  if (kind === "owner") {
    const id = row.id;
    if (typeof id !== "number") {
      return null;
    }
    const label =
      typeof row.name === "string" && row.name.trim() ? row.name.trim() : `Owner #${id}`;
    return { kind: "owner", ownerId: id, label };
  }

  if (kind === "rider") {
    const id = row.id;
    if (typeof id !== "number") {
      return null;
    }
    return { kind: "rider", userId: id, label: walletUserLabel(row) };
  }

  return null;
}

export function bikeRiderLabel(bike: Record<string, unknown>): string {
  const user = bike.user;
  if (user && typeof user === "object") {
    return walletUserLabel(user as Record<string, unknown>);
  }
  if (bike.userId != null) {
    return `User #${bike.userId}`;
  }
  return "—";
}

export function bikePlateLabel(bike: Record<string, unknown>): string {
  const plate = typeof bike.plateNumber === "string" ? bike.plateNumber.trim() : "";
  if (plate) {
    return plate;
  }
  if (typeof bike.id === "number") {
    return `Bike #${bike.id}`;
  }
  return "—";
}

export function cardSerialLabel(card: Record<string, unknown>): string {
  const serial =
    typeof card.serialNumber === "string" && card.serialNumber.trim()
      ? card.serialNumber.trim()
      : typeof card.id === "number"
        ? `#${card.id}`
        : "—";
  const type = typeof card.type === "string" ? card.type : "";
  return type ? `${serial} · ${type}` : serial;
}