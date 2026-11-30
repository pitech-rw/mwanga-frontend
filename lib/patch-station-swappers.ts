import { userMessageFromResponse } from "./api-errors";
import { authFetch } from "./auth";

export async function patchStationSwapperAssignments(params: {
  stationId: number;
  initialIds: ReadonlySet<number>;
  nextIds: ReadonlySet<number>;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const { stationId, initialIds, nextIds } = params;
  const toAdd = [...nextIds].filter((id) => !initialIds.has(id));
  const toRemove = [...initialIds].filter((id) => !nextIds.has(id));

  for (const id of toRemove) {
    const response = await authFetch(`/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ stationId: null }),
    });
    if (!response.ok) {
      return { ok: false, message: await userMessageFromResponse("create", response) };
    }
  }

  for (const id of toAdd) {
    const response = await authFetch(`/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ stationId }),
    });
    if (!response.ok) {
      return { ok: false, message: await userMessageFromResponse("create", response) };
    }
  }

  return { ok: true };
}