import { userMessageForNetwork, userMessageFromResponse } from "./api-errors";
import { authFetch } from "./auth";

export type StationAvailableBattery = {
  id: number;
  serialNumber: string;
  soc: number;
  soh: number | null;
  voltage: number | null;
  cycleCount: number | null;
};

export type SwapFeeQuote = {
  fullBatteryFee: number;
  incomingSoc: number;
  outgoingSoc: number;
  incomingValue: number;
  outgoingValue: number;
  fee: number;
  currency: string;
};

export type AssignBatteryResponse = {
  assignment: {
    swapId: number;
    feeQuote: SwapFeeQuote;
    serialNumber: string;
    status: string;
    [key: string]: unknown;
  };
  swap: Record<string, unknown>;
};

export async function fetchStationAvailableBatteries(stationId: number): Promise<StationAvailableBattery[]> {
  const response = await authFetch(`/stations/${stationId}/available-batteries`);
  if (!response.ok) {
    throw new Error(await userMessageFromResponse("load", response));
  }
  const data = (await response.json()) as unknown;
  return Array.isArray(data) ? (data as StationAvailableBattery[]) : [];
}

export async function assignSwapBattery(body: {
  swapperId: number;
  userId: number;
  stationId: number;
  bikeId: number;
  incomingBatterySerialNumber: string;
  outgoingBatterySerialNumber: string;
  notes?: string;
}): Promise<AssignBatteryResponse> {
  const response = await authFetch("/swaps/assign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(await userMessageFromResponse("create", response));
  }
  try {
    return (await response.json()) as AssignBatteryResponse;
  } catch {
    throw new Error(userMessageForNetwork("create"));
  }
}

export async function uploadSwapBatteryPercentagePhoto(
  swapId: number,
  file: File,
): Promise<Record<string, unknown>> {
  const form = new FormData();
  form.append("file", file);
  const response = await authFetch(`/swaps/${swapId}/battery-percentage`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) {
    throw new Error(await userMessageFromResponse("create", response));
  }
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error(userMessageForNetwork("create"));
  }
}

export type SwapCompleteAction = "collected" | "installed" | "completed" | "failed" | "cancelled";

export async function completeSwapStep(
  swapId: number,
  action: SwapCompleteAction,
  swapperId?: number,
): Promise<Record<string, unknown>> {
  const response = await authFetch(`/swaps/${swapId}/complete/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(swapperId != null ? { swapperId } : {}),
  });
  if (!response.ok) {
    throw new Error(await userMessageFromResponse("create", response));
  }
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error(userMessageForNetwork("create"));
  }
}