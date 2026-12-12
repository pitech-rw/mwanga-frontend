/** Query path for user pickers; defaults to active accounts only. */
export function usersListPath(
  type: string,
  options?: { activeOnly?: boolean; registered?: boolean },
): string {
  const params = new URLSearchParams({ type });
  if (options?.activeOnly !== false) {
    params.set("activeOnly", "true");
  }
  // Riders only: registered = wallet opened through Riders registration.
  if (options?.registered !== undefined) {
    params.set("registered", String(options.registered));
  }
  return `/users?${params.toString()}`;
}

export function isAssignableUser(row: { isActive?: boolean | null }): boolean {
  return row.isActive !== false;
}