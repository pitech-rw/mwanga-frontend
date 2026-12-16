/**
 * Cursor (keyset) pagination against the API's list endpoints.
 *
 * The server pages newest first when `limit` (and, after the first batch, `cursor`) is sent, and
 * returns the next batch's cursor in the `X-Next-Cursor` response header; the header is absent on
 * the last batch. Unknown query parameters are rejected with 400, so only send them to endpoints
 * listed here.
 */

export const NEXT_CURSOR_HEADER = "X-Next-Cursor";

/** Rows per request (server maximum is 100). */
export const PAGE_BATCH_SIZE = 50;

/** List endpoints that accept `limit` / `cursor`. `/users/riders` and `/users/swappers` do not. */
const PAGINATED_API_PATHS = new Set(["/swaps", "/batteries", "/bikes", "/cards", "/wallets", "/users"]);

export function isPaginatedApiPath(apiPath: string): boolean {
  return PAGINATED_API_PATHS.has(apiPath.split("?")[0]);
}

/** `apiPath` with `limit` and, for every batch after the first, the previous batch's cursor. */
export function pagedApiPath(apiPath: string, cursor: string | null, limit = PAGE_BATCH_SIZE): string {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) {
    params.set("cursor", cursor);
  }
  return `${apiPath}${apiPath.includes("?") ? "&" : "?"}${params.toString()}`;
}

export function nextCursorFrom(response: Response): string | null {
  return response.headers.get(NEXT_CURSOR_HEADER) || null;
}
