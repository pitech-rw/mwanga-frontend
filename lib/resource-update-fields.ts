import { batteryStatusOptionsForEdit } from "./battery-status";
import { bikeStatusSelectOptions } from "./bike-status";
import { ENTITY_STATUS_VALUES } from "./entity-status";
import { localizeField } from "./i18n/localize";
import type { TranslateFn } from "./i18n/translate";
import type { FieldSpec } from "./resource-create-config";
import type { ResourceSection } from "./resource-create-config";
import { getUserUpdateFieldsForRow } from "./user-update-fields";
import { walletUserLabel } from "./wallet-row-helpers";

const VIOLATION_STATUSES = ["open", "under_review", "resolved", "dismissed"] as const;
const VIOLATION_SEVERITIES = ["low", "medium", "high", "critical"] as const;

function selectOptions(values: readonly string[]) {
  return values.map((value) => ({ value, label: value.replace(/_/g, " ") }));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as Record<string, unknown>;
}

function personLabel(value: unknown): string {
  const record = asRecord(value);
  if (!record) {
    return "—";
  }
  const label = walletUserLabel(record);
  return label === "—" ? "—" : label;
}

function ownerLabel(value: unknown): string {
  const record = asRecord(value);
  if (!record) {
    return "—";
  }
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (name) {
    return name;
  }
  const email = typeof record.email === "string" ? record.email.trim() : "";
  return email || "—";
}

function stationLabel(value: unknown): string {
  const record = asRecord(value);
  if (!record) {
    return "—";
  }
  const code = typeof record.code === "string" ? record.code.trim() : "";
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (code && name) {
    return `${code} — ${name}`;
  }
  return name || code || "—";
}

/** Read-only name in place of a foreign-key id on edit forms. */
function linkedName(name: string, label: string, value: string): FieldSpec {
  return {
    name,
    label,
    type: "text",
    readOnly: true,
    displayOnly: true,
    defaultValue: value.trim() || "—",
  };
}

/**
 * Editable fields per resource (aligned with server `Update*Dto` optional properties).
 * Wallets use the dedicated wallet modals instead.
 */
export function getResourceUpdateFields(
  section: ResourceSection,
  row?: Record<string, unknown>,
): FieldSpec[] | null {
  switch (section) {
    case "inventory":
      // Stock corrections only: location, status and assignments move through transfer / issue / sale.
      if (row?.kind === "battery") {
        return [
          { name: "serialNumber", label: "Serial number", type: "text" },
          { name: "manufacturer", label: "Manufacturer", type: "text" },
          { name: "oem", label: "OEM", type: "text" },
          { name: "model", label: "Model", type: "text" },
          { name: "batteryType", label: "Battery type", type: "text" },
          { name: "capacity", label: "Capacity (kWh)", type: "number" },
          { name: "voltage", label: "Voltage", type: "number" },
          { name: "notes", label: "Notes", type: "textarea" },
        ];
      }
      if (row?.kind === "bike") {
        return [
          { name: "plateNumber", label: "Plate number", type: "text" },
          { name: "chassisNumber", label: "Chassis number", type: "text" },
          { name: "model", label: "Model", type: "text" },
          {
            name: "image",
            label: "Bike photo",
            type: "file",
            accept: "image/*",
            uploadKind: "bike",
          },
          { name: "notes", label: "Notes", type: "textarea" },
        ];
      }
      return [{ name: "notes", label: "Notes", type: "textarea" }];
    case "batteries":
      return [
        { name: "serialNumber", label: "Serial number", type: "text" },
        { name: "manufacturer", label: "Manufacturer", type: "text" },
        { name: "oem", label: "OEM", type: "text" },
        { name: "model", label: "Model", type: "text" },
        { name: "capacity", label: "Capacity (kWh)", type: "number" },
        { name: "batteryType", label: "Battery type", type: "text" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: batteryStatusOptionsForEdit(row),
        },
        { name: "soc", label: "State of charge (%)", type: "number", placeholder: "0–100" },
        { name: "soh", label: "State of health (%)", type: "number", placeholder: "0–100" },
        { name: "cycleCount", label: "Cycle count", type: "number" },
        { name: "voltage", label: "Voltage", type: "number" },
      ];
    case "bikes":
      return [
        { name: "plateNumber", label: "Plate number", type: "text" },
        { name: "chassisNumber", label: "Chassis number", type: "text" },
        { name: "serialNumber", label: "Serial number", type: "text" },
        { name: "model", label: "Model", type: "text" },
        {
          name: "image",
          label: "Bike photo",
          type: "file",
          accept: "image/*",
          uploadKind: "bike",
        },
        {
          name: "status",
          label: "Status",
          type: "select",
          options: bikeStatusSelectOptions(),
        },
        linkedName("owner", "Owner", ownerLabel(row?.owner)),
        linkedName("rider", "Rider", personLabel(row?.rider)),
      ];
    case "owners":
      return [
        { name: "name", label: "Display name", type: "text" },
        { name: "email", label: "Email", type: "email" },
        { name: "phone", label: "Phone", type: "text" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: selectOptions(ENTITY_STATUS_VALUES),
        },
        // Owner also rides their own fleet's bikes; needs a portal user (the server refuses otherwise).
        { name: "isRider", label: "Also rides their bike", type: "checkbox" },
        linkedName("portalUser", "Portal user", personLabel(row?.portalUser)),
      ];
    case "agents":
      return [
        { name: "name", label: "Display name", type: "text" },
        { name: "email", label: "Email", type: "email" },
        { name: "phone", label: "Phone", type: "text" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: selectOptions(ENTITY_STATUS_VALUES),
        },
        linkedName("portalUser", "Portal user", personLabel(row?.portalUser)),
      ];
    case "cards":
      return [
        { name: "token", label: "Token", type: "text", readOnly: true },
        { name: "serialNumber", label: "Serial number", type: "text", readOnly: true },
        { name: "type", label: "Type", type: "text", placeholder: "nfc", readOnly: true },
        // Status changes through the Block / Unblock row actions. Clear to remove the expiry.
        { name: "expiresAt", label: "Expires", type: "datetime-local" },
      ];
    case "roles":
      return [{ name: "name", label: "Role name", type: "text" }];
    case "stations":
      return [
        { name: "name", label: "Name", type: "text" },
        { name: "address", label: "Address", type: "text" },
        { name: "latitude", label: "Latitude", type: "number" },
        { name: "longitude", label: "Longitude", type: "number" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: selectOptions(ENTITY_STATUS_VALUES),
        },
        { name: "chargingCapacity", label: "Charging capacity", type: "number" },
        { name: "model", label: "Model", type: "text" },
        { name: "photo", label: "Station photo", type: "file", accept: "image/*" },
      ];
    case "warehouses":
      return [
        { name: "name", label: "Name", type: "text" },
        { name: "address", label: "Address", type: "text" },
        { name: "latitude", label: "Latitude", type: "number" },
        { name: "longitude", label: "Longitude", type: "number" },
        { name: "phone", label: "Phone", type: "text" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: selectOptions(["active", "inactive"]),
        },
        { name: "notes", label: "Notes", type: "textarea" },
      ];
    case "swaps":
      // Status and money move through the swap workflow / ledger; only metadata is editable.
      return [
        linkedName("swapper", "Swapper", personLabel(row?.swapper)),
        { name: "notes", label: "Notes", type: "textarea" },
      ];
    case "users":
      return null;
    case "violations":
      return [
        { name: "trackId", label: "Track ID", type: "text" },
        { name: "title", label: "Title", type: "text" },
        { name: "reason", label: "Reason", type: "textarea" },
        {
          name: "image",
          label: "Violation photo",
          type: "file",
          accept: "image/*",
          uploadKind: "violation",
        },
        { name: "occurredAt", label: "Occurred at", type: "datetime-local" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: selectOptions(VIOLATION_STATUSES),
        },
        {
          name: "severity",
          label: "Severity",
          type: "pills",
          options: selectOptions(VIOLATION_SEVERITIES),
        },
        linkedName("station", "Station", stationLabel(row?.station)),
        linkedName("reporter", "Reporter", personLabel(row?.reporter)),
        linkedName("offender", "Offender", personLabel(row?.offender)),
      ];
    case "wallets":
      return null;
    default:
      return null;
  }
}

export function getLocalizedResourceUpdateFields(
  section: ResourceSection,
  t: TranslateFn,
  row?: Record<string, unknown>,
) {
  const fields =
    section === "users" && row
      ? getUserUpdateFieldsForRow(row)
      : getResourceUpdateFields(section, row);
  if (!fields) {
    return null;
  }
  return fields.map((field) => localizeField(field, t));
}
