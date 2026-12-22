/**
 * Mirrored from `server/src/auth/permission-catalog.ts` for client-side action gating.
 */
export const PERMISSIONS = {
  system: {
    admin: "system:admin",
  },
  users: {
    read: "users:read",
    write: "users:write",
    delete: "users:delete",
  },
  roles: {
    read: "roles:read",
    write: "roles:write",
    delete: "roles:delete",
  },
  riders: {
    read: "riders:read",
    write: "riders:write",
    delete: "riders:delete",
  },
  owners: {
    read: "owners:read",
    write: "owners:write",
    delete: "owners:delete",
  },
  agents: {
    read: "agents:read",
    write: "agents:write",
    delete: "agents:delete",
  },
  bikes: {
    read: "bikes:read",
    write: "bikes:write",
    delete: "bikes:delete",
  },
  cards: {
    read: "cards:read",
    write: "cards:write",
    delete: "cards:delete",
  },
  batteries: {
    read: "batteries:read",
    write: "batteries:write",
    delete: "batteries:delete",
  },
  stations: {
    read: "stations:read",
    write: "stations:write",
    delete: "stations:delete",
  },
  warehouses: {
    read: "warehouses:read",
    write: "warehouses:write",
    delete: "warehouses:delete",
  },
  wallets: {
    read: "wallets:read",
    write: "wallets:write",
    credit: "wallets:credit",
    agentTopup: "wallets:agent-topup",
    delete: "wallets:delete",
  },
  companyAccounts: {
    read: "company-accounts:read",
    write: "company-accounts:write",
  },
  reconciliation: {
    read: "reconciliation:read",
  },
  /** Overview, Riders and Stations dashboard tabs (Finance needs `reconciliation:read`, Sales `sales:read`). */
  dashboard: {
    read: "dashboard:read",
  },
  receipts: {
    read: "receipts:read",
  },
  swaps: {
    read: "swaps:read",
    operate: "swaps:operate",
    write: "swaps:write",
    delete: "swaps:delete",
    override: "swaps:override",
  },
  violations: {
    read: "violations:read",
    write: "violations:write",
    delete: "violations:delete",
  },
  incidents: {
    read: "incidents:read",
    write: "incidents:write",
    review: "incidents:review",
  },
  inventory: {
    read: "inventory:read",
    write: "inventory:write",
    delete: "inventory:delete",
  },
  sales: {
    read: "sales:read",
    write: "sales:write",
    handover: "sales:handover",
    cancel: "sales:cancel",
  },
} as const;
