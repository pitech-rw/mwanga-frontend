/** Keep in sync with `server/src/bikes/bike-status.ts`. */
export const BIKE_STATUS_VALUES = ["available", "reserved", "active"] as const;

export type BikeStatusValue = (typeof BIKE_STATUS_VALUES)[number];

export const BIKE_STATUS_LABELS: Record<BikeStatusValue, string> = {
  available: "Available — ready for sale",
  reserved: "Reserved — ready for owner pickup",
  active: "Active — in use by a ride",
};

export function bikeStatusSelectOptions() {
  return BIKE_STATUS_VALUES.map((value) => ({
    value,
    label: BIKE_STATUS_LABELS[value],
  }));
}