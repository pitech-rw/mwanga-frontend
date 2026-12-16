import { translateFieldKey, type MessageKey, type TranslateFn } from "./i18n/translate";
import type { LocaleCode } from "./locale-storage";

/**
 * Turns the text the server records on an inventory movement into a readable sentence
 * (`fields_updated:plateNumber,model` → "Updated: Plate number, Model").
 * Text in an unknown format is shown as recorded, with underscores as spaces.
 */
export function movementDetailsLabel(
  details: string | null | undefined,
  t: TranslateFn,
  locale: LocaleCode,
): string {
  const value = details?.trim();
  if (!value) {
    return "—";
  }

  const fixed: Record<string, MessageKey> = {
    receive_bike: "movement.receiveBike",
    receive_battery: "movement.receiveBattery",
    return_to_warehouse: "movement.returned",
    notes_updated: "movement.notesUpdated",
  };
  if (Object.hasOwn(fixed, value)) {
    return t(fixed[value]);
  }

  // `transfer_out:WH-0002 optional note`
  const transfer = /^transfer_(in|out):(\S+)\s*([\s\S]*)$/.exec(value);
  if (transfer) {
    const [, direction, code, note] = transfer;
    const base = t(direction === "out" ? "movement.transferTo" : "movement.transferFrom", { code });
    return note ? `${base} · ${note}` : base;
  }

  if (value.startsWith("fields_updated:")) {
    const fields = value
      .slice("fields_updated:".length)
      .split(",")
      .map((field) => translateFieldKey(locale, field))
      .join(", ");
    return t("movement.fieldsUpdated", { fields });
  }

  if (value.startsWith("incident:")) {
    return t("movement.incident", { trackId: value.slice("incident:".length) });
  }

  return value.replace(/_/g, " ");
}
