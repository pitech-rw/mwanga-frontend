import { batteryStatusOptionsForEdit } from "./battery-status";
import { ENTITY_STATUS_VALUES } from "./entity-status";
import { localizeField } from "./i18n/localize";
import type { TranslateFn } from "./i18n/translate";
import type { FieldSpec } from "./resource-create-config";
import type { ResourceSection } from "./resource-create-config";
import { getUserUpdateFieldsForRow } from "./user-update-fields";

const VIOLATION_STATUSES = ["open", "under_review", "resolved", "dismissed"] as const;
const VIOLATION_SEVERITIES = ["low", "medium", "high", "critical"] as const;

function selectOptions(values: readonly string[]) {
  return values.map((value) => ({ value, label: value.replace(/_/g, " ") }));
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
          type: "pills",
          options: selectOptions(ENTITY_STATUS_VALUES),
        },
        { name: "ownerId", label: "Owner ID", type: "number" },
        { name: "userId", label: "Rider user ID", type: "number" },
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
        { name: "userId", label: "Portal user ID", type: "number" },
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
        { name: "userId", label: "Portal user ID", type: "number" },
      ];
    case "cards":
      return [
        { name: "token", label: "Token", type: "text" },
        { name: "serialNumber", label: "Serial number", type: "text" },
        { name: "type", label: "Type", type: "text", placeholder: "nfc" },
        {
          name: "status",
          label: "Status",
          type: "pills",
          options: selectOptions(ENTITY_STATUS_VALUES),
        },
        { name: "userId", label: "User ID", type: "number" },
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
        { name: "swapperId", label: "Swapper ID", type: "number" },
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
        { name: "stationId", label: "Station ID", type: "number" },
        { name: "reporterId", label: "Reporter user ID", type: "number" },
        { name: "offenderId", label: "Offender user ID", type: "number" },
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
