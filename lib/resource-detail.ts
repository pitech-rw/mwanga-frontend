import { getApiUrl } from "./api";
import type { Section } from "./nav";
import { translateFieldKey, type MessageKey, type TranslateFn } from "./i18n/translate";
import type { LocaleCode } from "./locale-storage";
import { DEFAULT_CURRENCY } from "./default-currency";
import { formatDetailLocalDate, formatDetailLocalDateTime, isTableDateFieldKey } from "./format-datetime";
import { walletCurrency, walletHolderCell } from "./wallet-row-helpers";

export type ResourceDetailGroup = {
  title: string;
  rows: [string, string][];
};

/** Payload for the dashboard record detail dialog (structured like a confirmation panel). */
export type ResourceDetailPayload = {
  section: Section;
  /** Main dialog title (e.g. "Battery · BAT-1024"). */
  headingTitle: string;
  /** Short line under the title. */
  description: string;
  /** Optional eyebrow above the summary (e.g. resource name from nav). */
  eyebrow?: string;
  /** 2–4 highlighted rows for the summary card. */
  summary: [string, string][];
  /** Optional grouped blocks (e.g. linked fleet owner on a rider). */
  groups?: ResourceDetailGroup[];
  /** Remaining fields (label formatted from keys). */
  rows: [string, string][];
  /** Image URLs to preview (not repeated as raw strings in rows). */
  images?: { label: string; url: string }[];
  /** Original API row (same object as the table row). */
  row: Record<string, unknown>;
};

function formatFieldLabel(key: string, locale?: LocaleCode): string {
  if (locale) {
    return translateFieldKey(locale, key);
  }
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function dl(t: TranslateFn | undefined, key: MessageKey, fallback: string): string {
  return t ? t(key) : fallback;
}

function pickString(row: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const v = row[key];
    if (typeof v === "string" && v.trim()) {
      return v;
    }
  }
  return undefined;
}

function swapOperatorSoc(row: Record<string, unknown>, direction: "in" | "out"): number | null {
  const readings = row.readings;
  if (!Array.isArray(readings)) {
    return null;
  }
  for (const entry of readings) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const r = entry as { direction?: string; soc?: unknown };
    if (r.direction !== direction) {
      continue;
    }
    if (typeof r.soc === "number" && Number.isFinite(r.soc)) {
      return r.soc;
    }
    const n = Number(r.soc);
    if (Number.isFinite(n)) {
      return n;
    }
  }
  return null;
}

function resolvePublicAssetUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  if (url.startsWith("/")) {
    return `${getApiUrl()}${url}`;
  }
  return url;
}

function formatDetailCellValue(
  key: string,
  value: unknown,
  cellText: (value: unknown) => string,
  options?: { dateOnly?: boolean },
): string {
  if (isTableDateFieldKey(key) || key === "lastLoginAt") {
    const formatted = options?.dateOnly ? formatDetailLocalDate(value) : formatDetailLocalDateTime(value);
    if (formatted) {
      return formatted;
    }
  }
  return cellText(value);
}

function buildFleetOwnerDetailGroup(
  row: Record<string, unknown>,
  translate?: TranslateFn,
): ResourceDetailGroup | null {
  const rows: [string, string][] = [];
  const fleetOwner = row.fleetOwner;

  if (fleetOwner && typeof fleetOwner === "object") {
    const owner = fleetOwner as Record<string, unknown>;
    const name = pickString(owner, "name");
    if (name) {
      rows.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
    }
    const phone = pickString(owner, "phone");
    if (phone) {
      rows.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
    }
    const email = pickString(owner, "email");
    if (email) {
      rows.push([dl(translate, "detail.labels.email" as MessageKey, "Email"), email]);
    }
    const status = pickString(owner, "status");
    if (status) {
      rows.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), status]);
    }
  } else if (row.ownerId != null) {
    rows.push([
      dl(translate, "detail.labels.ownerId" as MessageKey, "Owner ID"),
      String(row.ownerId),
    ]);
  }

  if (rows.length === 0) {
    return null;
  }

  return {
    title: dl(translate, "detail.labels.fleetOwner" as MessageKey, "Fleet owner"),
    rows,
  };
}

function fillOwnerRecordDetail(
  row: Record<string, unknown>,
  idStr: string,
  cellText: (value: unknown) => string,
  translate: TranslateFn | undefined,
  usedKeys: Set<string>,
  summary: [string, string][],
  images: { label: string; url: string }[],
): string {
  const name = pickString(row, "name") ?? idStr;
  usedKeys.add("name");
  summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);

  const phone = pickString(row, "phone");
  if (phone) {
    usedKeys.add("phone");
    summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
  }

  const email = pickString(row, "email");
  if (email) {
    usedKeys.add("email");
    summary.push([dl(translate, "detail.labels.email" as MessageKey, "Email"), email]);
  }

  const status = pickString(row, "status");
  if (status) {
    usedKeys.add("status");
    summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), status]);
  }

  usedKeys.add("isRider");
  if (row.isRider === true) {
    summary.push([
      dl(translate, "detail.labels.alsoRides" as MessageKey, "Also rides"),
      dl(translate, "detail.values.ownerRides" as MessageKey, "Rides one of their own bikes"),
    ]);
  }

  const wallet = row.wallet;
  if (wallet && typeof wallet === "object") {
    usedKeys.add("wallet");
    const w = wallet as Record<string, unknown>;
    usedKeys.add("balance");
    usedKeys.add("currency");
    summary.push([
      dl(translate, "detail.labels.balance" as MessageKey, "Balance"),
      `${cellText(w.balance)} ${walletCurrency(w)}`.trim(),
    ]);
  }

  const createdLabel = formatDetailLocalDate(row.createdAt);
  if (createdLabel) {
    usedKeys.add("createdAt");
    summary.push([dl(translate, "detail.labels.created" as MessageKey, "Created"), createdLabel]);
  }

  const updatedLabel = formatDetailLocalDate(row.updatedAt);
  if (updatedLabel) {
    usedKeys.add("updatedAt");
    summary.push([dl(translate, "detail.labels.updated" as MessageKey, "Updated"), updatedLabel]);
  }

  usedKeys.add("portalUser");
  usedKeys.add("userId");
  const portalUser = row.portalUser;
  if (portalUser && typeof portalUser === "object") {
    const portal = portalUser as Record<string, unknown>;
    const nationalId = pickString(portal, "nationalId");
    if (nationalId) {
      summary.push([dl(translate, "detail.labels.nationalId" as MessageKey, "National ID"), nationalId]);
    }
    const lastLogin = portal.lastLoginAt;
    if (lastLogin != null && lastLogin !== "") {
      summary.push([
        dl(translate, "detail.labels.lastLogin" as MessageKey, "Last login"),
        formatDetailCellValue("lastLoginAt", lastLogin, cellText),
      ]);
    }
    pushDetailImage(
      portal,
      "image",
      dl(translate, "detail.labels.photo" as MessageKey, "Photo"),
      usedKeys,
      images,
    );
  }

  for (const key of OWNER_DETAIL_HIDDEN_FIELD_KEYS) {
    usedKeys.add(key);
  }

  return `Owner · ${name}`;
}

function pushDetailImage(
  row: Record<string, unknown>,
  fieldKey: string,
  label: string,
  usedKeys: Set<string>,
  images: { label: string; url: string }[],
): void {
  const url = pickString(row, fieldKey);
  if (!url) {
    return;
  }
  usedKeys.add(fieldKey);
  images.push({ label, url: resolvePublicAssetUrl(url) });
}

export function buildResourceDetailPayload(
  section: Section,
  resourceTitle: string,
  row: Record<string, unknown>,
  cellText: (value: unknown) => string,
  translate?: TranslateFn,
  locale?: LocaleCode,
): ResourceDetailPayload {
  const id = row.id;
  const idStr = id != null ? String(id) : "—";

  const rawFiltered = Object.entries(row).filter(([key]) => !isRelationOrMetaKey(key));
  const usedKeys = new Set<string>();
  const images: { label: string; url: string }[] = [];

  const summary: [string, string][] = [];
  const groups: ResourceDetailGroup[] = [];
  let headingTitle = `${resourceTitle} · ${idStr}`;
  let description = `Record #${idStr}. Use the actions menu (⋯) on the table row to attach, edit, or delete.`;

  switch (section) {
    case "batteries": {
      const serial = pickString(row, "serialNumber") ?? idStr;
      headingTitle = `Battery · ${serial}`;
      description =
        "Pack details. A battery is either at a station or on a bike—not both.";
      usedKeys.add("serialNumber");
      summary.push([dl(translate, "detail.labels.serial" as MessageKey, "Serial"), serial]);
      const status = pickString(row, "status");
      if (status) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), status]);
      }
      const model = pickString(row, "model");
      if (model) {
        usedKeys.add("model");
        summary.push([dl(translate, "detail.labels.model" as MessageKey, "Model"), model]);
      }
      const capacityKwh = row.capacity;
      if (capacityKwh != null && capacityKwh !== "") {
        usedKeys.add("capacity");
        summary.push([dl(translate, "detail.labels.capacity" as MessageKey, "Capacity"), `${capacityKwh} kWh`]);
      }
      usedKeys.add("soc");
      usedKeys.add("soh");
      summary.push([dl(translate, "detail.labels.socSoh" as MessageKey, "SOC / SOH"), `${cellText(row.soc)} / ${cellText(row.soh)}`]);
      const station = row.station;
      const bike = row.bike;
      if (station && typeof station === "object") {
        usedKeys.add("stationId");
        const s = station as Record<string, unknown>;
        const code = typeof s.code === "string" ? s.code : "";
        const name = typeof s.name === "string" ? s.name : "";
        summary.push([dl(translate, "detail.labels.station" as MessageKey, "Station"), code && name ? `${code} — ${name}` : cellText(station)]);
      } else if (row.stationId != null) {
        usedKeys.add("stationId");
        summary.push([formatFieldLabel("stationId"), String(row.stationId)]);
      }
      if (bike && typeof bike === "object") {
        const b = bike as Record<string, unknown>;
        const plate =
          typeof b.plateNumber === "string" ? b.plateNumber : typeof b.chassisNumber === "string" ? b.chassisNumber : "";
        summary.push([dl(translate, "detail.labels.bike" as MessageKey, "Bike"), plate || cellText(bike)]);
      }
      break;
    }
    case "bikes": {
      const plate = pickString(row, "plateNumber");
      headingTitle = `Bike · ${plate ?? pickString(row, "chassisNumber") ?? idStr}`;
      description = "Vehicle record. Rider and current battery show in the summary when linked.";
      usedKeys.add("plateNumber");
      summary.push([dl(translate, "detail.labels.plate" as MessageKey, "Plate"), plate ?? "—"]);
      const model = pickString(row, "model");
      if (model) {
        usedKeys.add("model");
        summary.push([dl(translate, "detail.labels.model" as MessageKey, "Model"), model]);
      }
      const status = pickString(row, "status");
      if (status) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), status]);
      }
      const owner = row.owner;
      if (owner && typeof owner === "object") {
        const o = owner as Record<string, unknown>;
        usedKeys.add("ownerId");
        usedKeys.add("owner");
        const ownerName = typeof o.name === "string" ? o.name.trim() : "";
        summary.push([dl(translate, "detail.labels.owner" as MessageKey, "Owner"), ownerName || cellText(owner)]);
      } else if (row.ownerId != null) {
        usedKeys.add("ownerId");
        summary.push([dl(translate, "detail.labels.owner" as MessageKey, "Owner"), `Owner #${row.ownerId}`]);
      }
      const pack = row.currentBattery;
      usedKeys.add("currentBatteryId");
      usedKeys.add("currentBattery");
      if (pack && typeof pack === "object") {
        const serial = pickString(pack as Record<string, unknown>, "serialNumber");
        summary.push([
          dl(translate, "detail.labels.batteryInstalled" as MessageKey, "Battery installed"),
          serial ?? cellText(pack),
        ]);
      } else if (row.currentBatteryId != null) {
        summary.push([
          dl(translate, "detail.labels.batteryInstalled" as MessageKey, "Battery installed"),
          `Battery #${row.currentBatteryId}`,
        ]);
      } else {
        summary.push([
          dl(translate, "detail.labels.batteryInstalled" as MessageKey, "Battery installed"),
          dl(translate, "common.no" as MessageKey, "No"),
        ]);
      }
      pushDetailImage(
        row,
        "image",
        dl(translate, "fields.keys.image" as MessageKey, "Photo"),
        usedKeys,
        images,
      );
      break;
    }
    case "owners": {
      headingTitle = fillOwnerRecordDetail(row, idStr, cellText, translate, usedKeys, summary, images);
      description = "";
      break;
    }
    case "agents": {
      const name = pickString(row, "name") ?? idStr;
      headingTitle = `Agent · ${name}`;
      description = "Float profile linked to an agent user account.";
      usedKeys.add("name");
      summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      const email = pickString(row, "email");
      if (email) {
        usedKeys.add("email");
        summary.push([dl(translate, "detail.labels.email" as MessageKey, "Email"), email]);
      }
      const phone = pickString(row, "phone");
      if (phone) {
        usedKeys.add("phone");
        summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
      }
      break;
    }
    case "riders": {
      if (pickString(row, "directoryKind") === "owner") {
        headingTitle = fillOwnerRecordDetail(row, idStr, cellText, translate, usedKeys, summary, images);
        description = "";
        break;
      }
      const username = pickString(row, "username") ?? idStr;
      const name = [pickString(row, "firstName"), pickString(row, "lastName")].filter(Boolean).join(" ").trim();
      headingTitle = name ? `Rider · ${name}` : `Rider · @${username}`;
      description = "";
      usedKeys.add("username");
      summary.push([dl(translate, "detail.labels.username" as MessageKey, "Username"), `@${username}`]);
      if (name) {
        usedKeys.add("firstName");
        usedKeys.add("lastName");
        summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      }
      usedKeys.add("ownerOperator");
      if (row.ownerOperator === true) {
        summary.push([
          dl(translate, "detail.labels.alsoOwner" as MessageKey, "Also the owner"),
          dl(translate, "detail.values.ridesOwnFleet" as MessageKey, "Rides their own fleet"),
        ]);
      }
      const phone = pickString(row, "phone");
      if (phone) {
        usedKeys.add("phone");
        summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
      }
      const email = pickString(row, "email");
      if (email) {
        usedKeys.add("email");
        summary.push([dl(translate, "detail.labels.email" as MessageKey, "Email"), email]);
      }

      const createdLabel = formatDetailLocalDate(row.createdAt);
      if (createdLabel) {
        usedKeys.add("createdAt");
        summary.push([dl(translate, "detail.labels.created" as MessageKey, "Created"), createdLabel]);
      }
      const updatedLabel = formatDetailLocalDate(row.updatedAt);
      if (updatedLabel) {
        usedKeys.add("updatedAt");
        summary.push([dl(translate, "detail.labels.updated" as MessageKey, "Updated"), updatedLabel]);
      }

      usedKeys.add("ownerId");
      usedKeys.add("fleetOwner");
      const fleetOwnerGroup = buildFleetOwnerDetailGroup(row, translate);
      if (fleetOwnerGroup) {
        groups.push(fleetOwnerGroup);
      }

      const riderWallet = row.riderWallet ?? row.wallet;
      if (riderWallet && typeof riderWallet === "object") {
        usedKeys.add("riderWallet");
        usedKeys.add("wallet");
        const w = riderWallet as Record<string, unknown>;
        usedKeys.add("balance");
        usedKeys.add("currency");
        summary.push([
          dl(translate, "detail.labels.balance" as MessageKey, "Balance"),
          `${cellText(w.balance)} ${walletCurrency(w)}`.trim(),
        ]);
      }
      usedKeys.add("directoryKind");
      for (const key of RIDER_DETAIL_HIDDEN_FIELD_KEYS) {
        usedKeys.add(key);
      }
      break;
    }
    case "users": {
      const username = pickString(row, "username") ?? idStr;
      const name = [pickString(row, "firstName"), pickString(row, "lastName")].filter(Boolean).join(" ").trim();
      const accountType = pickString(row, "type");
      headingTitle = name ? `User · ${name}` : `User · @${username}`;
      description = "Account overview for this role type.";
      usedKeys.add("username");
      summary.push([dl(translate, "detail.labels.username" as MessageKey, "Username"), `@${username}`]);
      if (name) {
        usedKeys.add("firstName");
        usedKeys.add("lastName");
        summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      }
      if (accountType) {
        usedKeys.add("type");
        summary.push([dl(translate, "detail.labels.roleType" as MessageKey, "Role type"), accountType]);
      }
      const signIn =
        row.isActive === false
          ? dl(translate, "detail.labels.signInInactive" as MessageKey, "Deactivated")
          : dl(translate, "detail.labels.signInActive" as MessageKey, "Active");
      usedKeys.add("isActive");
      summary.push([dl(translate, "detail.labels.signInStatus" as MessageKey, "Sign-in"), signIn]);

      const role = row.role;
      if (role && typeof role === "object" && pickString(role as Record<string, unknown>, "name")) {
        usedKeys.add("role");
        usedKeys.add("roleId");
        summary.push([
          dl(translate, "detail.labels.role" as MessageKey, "Role"),
          pickString(role as Record<string, unknown>, "name") ?? cellText(role),
        ]);
      }

      const email = pickString(row, "email");
      if (email) {
        usedKeys.add("email");
        summary.push([dl(translate, "detail.labels.email" as MessageKey, "Email"), email]);
      }
      const phone = pickString(row, "phone");
      if (phone) {
        usedKeys.add("phone");
        summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
      }
      const address = pickString(row, "address");
      if (address) {
        usedKeys.add("address");
        summary.push([dl(translate, "detail.labels.address" as MessageKey, "Address"), address]);
      }
      const nationalId = pickString(row, "nationalId");
      if (nationalId) {
        usedKeys.add("nationalId");
        summary.push([dl(translate, "detail.labels.nationalId" as MessageKey, "National ID"), nationalId]);
      }

      if (accountType === "swapper") {
        const assignedStation = row.assignedStation;
        if (assignedStation && typeof assignedStation === "object") {
          usedKeys.add("stationId");
          usedKeys.add("assignedStation");
          const s = assignedStation as Record<string, unknown>;
          const code = typeof s.code === "string" ? s.code : "";
          const stationName = typeof s.name === "string" ? s.name : "";
          summary.push([
            dl(translate, "detail.labels.station" as MessageKey, "Station"),
            code && stationName ? `${code} — ${stationName}` : cellText(assignedStation),
          ]);
        } else if (row.stationId != null) {
          usedKeys.add("stationId");
          summary.push([dl(translate, "detail.labels.station" as MessageKey, "Station"), String(row.stationId)]);
        }
      }

      if (accountType === "rider") {
        const fleetOwner = row.fleetOwner;
        if (fleetOwner && typeof fleetOwner === "object") {
          usedKeys.add("ownerId");
          usedKeys.add("fleetOwner");
          const o = fleetOwner as Record<string, unknown>;
          const ownerName = typeof o.name === "string" ? o.name : cellText(fleetOwner);
          summary.push([dl(translate, "detail.labels.fleetOwner" as MessageKey, "Fleet owner"), ownerName]);
        } else if (row.ownerId != null) {
          usedKeys.add("ownerId");
          summary.push([
            dl(translate, "detail.labels.fleetOwner" as MessageKey, "Fleet owner"),
            `#${String(row.ownerId)}`,
          ]);
        }
      }

      const lastLogin = row.lastLoginAt;
      if (lastLogin != null && lastLogin !== "") {
        usedKeys.add("lastLoginAt");
        summary.push([
          dl(translate, "detail.labels.lastLogin" as MessageKey, "Last login"),
          formatDetailCellValue("lastLoginAt", lastLogin, cellText),
        ]);
      }

      for (const key of ["kycStatus", "image", "passwordHash", "id"] as const) {
        usedKeys.add(key);
      }
      if (accountType !== "swapper") {
        usedKeys.add("stationId");
        usedKeys.add("assignedStation");
      }
      if (accountType !== "rider") {
        usedKeys.add("ownerId");
        usedKeys.add("fleetOwner");
      }
      break;
    }
    case "warehouses": {
      const name = pickString(row, "name") ?? idStr;
      const code = pickString(row, "code");
      headingTitle = `Warehouse · ${name}`;
      description = "Stock location for bikes and batteries.";
      if (code) {
        usedKeys.add("code");
        summary.push([dl(translate, "detail.labels.code" as MessageKey, "Code"), code]);
      }
      usedKeys.add("name");
      summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      const street = pickString(row, "address");
      if (street) {
        usedKeys.add("address");
        summary.push([dl(translate, "detail.labels.address" as MessageKey, "Address"), street]);
      }
      const phone = pickString(row, "phone");
      if (phone) {
        usedKeys.add("phone");
        summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
      }
      const st = pickString(row, "status");
      if (st) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), st]);
      }
      const itemCount = row.itemCount;
      if (itemCount != null) {
        usedKeys.add("itemCount");
        summary.push([dl(translate, "detail.labels.stockCount" as MessageKey, "Stock count"), String(itemCount)]);
      }
      if (row.bikeCount != null) {
        usedKeys.add("bikeCount");
        summary.push([
          dl(translate, "detail.labels.bikesInStock" as MessageKey, "Bikes in stock"),
          String(row.bikeCount),
        ]);
      }
      if (row.batteryCount != null) {
        usedKeys.add("batteryCount");
        summary.push([
          dl(translate, "detail.labels.batteriesInStock" as MessageKey, "Batteries in stock"),
          String(row.batteryCount),
        ]);
      }
      break;
    }
    case "stations": {
      const name = pickString(row, "name") ?? idStr;
      const code = pickString(row, "code");
      headingTitle = `Station · ${name}`;
      description = "";
      if (code) {
        usedKeys.add("code");
        summary.push([dl(translate, "detail.labels.code" as MessageKey, "Code"), code]);
      }
      usedKeys.add("name");
      summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      const street = pickString(row, "address");
      if (street) {
        usedKeys.add("address");
        summary.push([dl(translate, "detail.labels.address" as MessageKey, "Address"), street]);
      }
      const chargingCap = row.chargingCapacity;
      if (chargingCap != null) {
        usedKeys.add("chargingCapacity");
        summary.push([dl(translate, "detail.labels.chargingCapacity" as MessageKey, "Charging capacity"), String(chargingCap)]);
      }
      const stationModel = pickString(row, "model");
      if (stationModel) {
        usedKeys.add("model");
        summary.push([dl(translate, "detail.labels.model" as MessageKey, "Model"), stationModel]);
      }
      pushDetailImage(
        row,
        "photo",
        dl(translate, "detail.labels.photo" as MessageKey, "Photo"),
        usedKeys,
        images,
      );
      const st = pickString(row, "status");
      if (st) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), st]);
      }
      const operators = row.operators;
      const batteries = row.batteries;
      const transactions = row.transactions;
      if (Array.isArray(operators)) {
        usedKeys.add("operators");
        const operatorLabels = operators
          .map((op) => {
            if (!op || typeof op !== "object") {
              return "";
            }
            const record = op as Record<string, unknown>;
            const first = typeof record.firstName === "string" ? record.firstName : "";
            const last = typeof record.lastName === "string" ? record.lastName : "";
            const username = typeof record.username === "string" ? record.username : "";
            const combined = [first, last].filter(Boolean).join(" ").trim();
            if (combined) {
              return username ? `${combined} (@${username})` : combined;
            }
            return username || (typeof record.id === "number" ? `#${record.id}` : "");
          })
          .filter((label) => label.length > 0);
        const operatorsCell =
          operatorLabels.length > 0
            ? operatorLabels.length > 4
              ? `${operatorLabels.slice(0, 4).join(", ")} (+${operatorLabels.length - 4})`
              : operatorLabels.join(", ")
            : String(operators.length);
        summary.push([dl(translate, "detail.labels.operators" as MessageKey, "Operators"), operatorsCell]);
      }
      if (Array.isArray(batteries)) {
        usedKeys.add("batteries");
        summary.push([dl(translate, "detail.labels.batteriesOnSite" as MessageKey, "Batteries on site"), String(batteries.length)]);
      }
      if (Array.isArray(transactions)) {
        usedKeys.add("transactions");
        summary.push([dl(translate, "detail.labels.swaps" as MessageKey, "Swaps"), String(transactions.length)]);
      }
      usedKeys.add("batteryCount");
      usedKeys.add("transactionCount");
      break;
    }
    case "swaps": {
      headingTitle = `Swap · #${idStr}`;
      description =
        "Operator flow: assign with incoming/outgoing serials and operator-read SOC (readings), verification photo, then complete steps. Fee is charged from the rider wallet on completed.";
      const st = pickString(row, "status");
      if (st) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), st]);
      }
      const pay = pickString(row, "paymentStatus");
      if (pay) {
        usedKeys.add("paymentStatus");
        summary.push([dl(translate, "detail.labels.payment" as MessageKey, "Payment"), pay]);
      }
      if (row.fee != null) {
        usedKeys.add("fee");
        summary.push([
          dl(translate, "detail.labels.swapFee" as MessageKey, "Swap fee (quoted)"),
          cellText(row.fee),
        ]);
      }
      if (Array.isArray(row.readings)) {
        usedKeys.add("readings");
      }
      const swapper = row.swapper;
      if (swapper && typeof swapper === "object") {
        usedKeys.add("swapper");
        usedKeys.add("swapperId");
        const s = swapper as Record<string, unknown>;
        const fullName = [pickString(s, "firstName"), pickString(s, "lastName")].filter(Boolean).join(" ").trim();
        summary.push([
          formatFieldLabel("swapper", locale),
          fullName || pickString(s, "username") || (row.swapperId != null ? `#${row.swapperId}` : "—"),
        ]);
      }
      const oldBattery = row.oldBattery;
      if (oldBattery && typeof oldBattery === "object") {
        const ob = oldBattery as Record<string, unknown>;
        usedKeys.add("oldBattery");
        usedKeys.add("oldBatteryId");
        const serial = pickString(ob, "serialNumber");
        const inSoc = swapOperatorSoc(row, "in");
        const soc = inSoc != null ? `${inSoc}%` : "—";
        summary.push([
          dl(translate, "detail.labels.incomingPack" as MessageKey, "Incoming pack"),
          serial ? `${serial} · ${soc}` : cellText(oldBattery),
        ]);
      }
      const newBattery = row.newBattery;
      if (newBattery && typeof newBattery === "object") {
        const nb = newBattery as Record<string, unknown>;
        usedKeys.add("newBattery");
        usedKeys.add("newBatteryId");
        const serial = pickString(nb, "serialNumber");
        const outSoc = swapOperatorSoc(row, "out");
        const soc = outSoc != null ? `${outSoc}%` : "—";
        summary.push([
          dl(translate, "detail.labels.outgoingPack" as MessageKey, "Outgoing pack"),
          serial ? `${serial} · ${soc}` : cellText(newBattery),
        ]);
      }
      pushDetailImage(
        row,
        "batteryPercentagePhotoUrl",
        dl(translate, "detail.labels.batteryPercentagePhoto" as MessageKey, "Battery % photo"),
        usedKeys,
        images,
      );
      break;
    }
    case "cards": {
      const token = pickString(row, "token");
      const sn = pickString(row, "serialNumber");
      headingTitle = sn ? `Card · ${sn}` : token ? `Card · ${token.slice(0, 10)}…` : `Card · ${idStr}`;
      description = "NFC card. Token is truncated in the title; full values are in the field list.";
      usedKeys.add("type");
      usedKeys.add("rider");
      if (token) {
        usedKeys.add("token");
        summary.push([dl(translate, "detail.labels.tokenPreview" as MessageKey, "Token preview"), `${token.length > 20 ? `${token.slice(0, 16)}…` : token}`]);
      }
      if (sn) {
        usedKeys.add("serialNumber");
        summary.push([dl(translate, "detail.labels.serial" as MessageKey, "Serial"), sn]);
      }
      const rider = row.rider;
      if (rider && typeof rider === "object") {
        const user = rider as Record<string, unknown>;
        const riderFields: [string, string][] = [
          ["username", dl(translate, "detail.labels.username" as MessageKey, "Username")],
          ["firstName", formatFieldLabel("firstName", locale)],
          ["lastName", formatFieldLabel("lastName", locale)],
          ["email", dl(translate, "detail.labels.email" as MessageKey, "Email")],
          ["phone", dl(translate, "detail.labels.phone" as MessageKey, "Phone")],
        ];
        for (const [key, label] of riderFields) {
          const value = user[key];
          summary.push([label, typeof value === "string" && value.trim() ? value.trim() : "—"]);
        }
      }
      break;
    }
    case "companyAccounts": {
      const name = pickString(row, "name");
      headingTitle = name ? `Account · ${name}` : `Account · #${idStr}`;
      description = "Company bank account (asset) for verified float inflows.";
      if (name) {
        usedKeys.add("name");
        summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      }
      const bank = pickString(row, "bankName");
      if (bank) {
        usedKeys.add("bankName");
        summary.push([dl(translate, "detail.labels.bank" as MessageKey, "Bank"), bank]);
      }
      const acct = pickString(row, "accountNumber");
      if (acct) {
        usedKeys.add("accountNumber");
        summary.push([dl(translate, "detail.labels.accountNumber" as MessageKey, "Account number"), acct]);
      }
      if (row.balance != null) {
        usedKeys.add("balance");
        summary.push([dl(translate, "detail.labels.balance" as MessageKey, "Balance"), cellText(row.balance)]);
      }
      usedKeys.add("currency");
      summary.push([dl(translate, "detail.labels.currency" as MessageKey, "Currency"), DEFAULT_CURRENCY]);
      break;
    }
    case "wallets": {
      headingTitle = `Wallet · #${idStr}`;
      description = "Liability account for an owner, a rider, or an agent float. Balance changes only via the ledger.";
      const holder = walletHolderCell(row);
      if (holder.label !== "—") {
        summary.push([dl(translate, "detail.labels.holder" as MessageKey, "Holder"), holder.label]);
        if (holder.type !== "—") {
          summary.push([dl(translate, "detail.labels.holderKind" as MessageKey, "Holder type"), holder.type]);
        }
      }
      usedKeys.add("ownerId");
      usedKeys.add("owner");
      usedKeys.add("userId");
      usedKeys.add("riderUser");
      usedKeys.add("agentId");
      usedKeys.add("agent");
      const owner = row.owner;
      if (owner && typeof owner === "object") {
        const email = pickString(owner as Record<string, unknown>, "email");
        if (email) {
          summary.push([dl(translate, "detail.labels.email" as MessageKey, "Email"), email]);
        }
      }
      const agent = row.agent;
      if (agent && typeof agent === "object") {
        const phone = pickString(agent as Record<string, unknown>, "phone");
        if (phone) {
          summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
        }
      }
      const rider = row.riderUser;
      if (rider && typeof rider === "object") {
        const phone = pickString(rider as Record<string, unknown>, "phone");
        if (phone) {
          summary.push([dl(translate, "detail.labels.phone" as MessageKey, "Phone"), phone]);
        }
      }
      if (row.balance != null) {
        usedKeys.add("balance");
        summary.push([dl(translate, "detail.labels.balance" as MessageKey, "Balance"), cellText(row.balance)]);
      }
      usedKeys.add("currency");
      summary.push([dl(translate, "detail.labels.currency" as MessageKey, "Currency"), walletCurrency(row)]);
      break;
    }
    case "incidents": {
      const track = pickString(row, "trackId") ?? idStr;
      headingTitle = `Incident · ${track}`;
      description = "Damaged or faulty battery pack reported at a station.";
      usedKeys.add("trackId");
      summary.push([dl(translate, "detail.labels.trackId" as MessageKey, "Track ID"), track]);
      const st = pickString(row, "status");
      if (st) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), st.replace(/_/g, " ")]);
      }
      const battery = row.battery;
      if (battery && typeof battery === "object") {
        const serial = pickString(battery as Record<string, unknown>, "serialNumber");
        if (serial) {
          summary.push(["Battery", serial]);
        }
      }
      const station = row.station;
      if (station && typeof station === "object") {
        const name = pickString(station as Record<string, unknown>, "name");
        if (name) {
          summary.push([dl(translate, "detail.labels.station" as MessageKey, "Station"), name]);
        }
      }
      pushDetailImage(
        row,
        "image",
        dl(translate, "fields.keys.image" as MessageKey, "Photo"),
        usedKeys,
        images,
      );
      break;
    }
    case "violations": {
      const violationTitle = pickString(row, "title");
      headingTitle = violationTitle ? `Violation · ${violationTitle}` : `Violation · #${idStr}`;
      description = "Compliance case with severity and status.";
      if (violationTitle) {
        usedKeys.add("title");
        summary.push([dl(translate, "detail.labels.title" as MessageKey, "Title"), violationTitle]);
      }
      const st = pickString(row, "status");
      if (st) {
        usedKeys.add("status");
        summary.push([dl(translate, "detail.labels.status" as MessageKey, "Status"), st]);
      }
      pushDetailImage(
        row,
        "image",
        dl(translate, "fields.keys.image" as MessageKey, "Photo"),
        usedKeys,
        images,
      );
      break;
    }
    case "roles": {
      const name = pickString(row, "name");
      headingTitle = name ? `Role · ${name}` : `Role · #${idStr}`;
      description = "Named role used for permission grouping.";
      if (name) {
        usedKeys.add("name");
        summary.push([dl(translate, "detail.labels.name" as MessageKey, "Name"), name]);
      }
      break;
    }
    case "inventory": {
      const kind = pickString(row, "kind") ?? "item";
      usedKeys.add("kind");
      summary.push([dl(translate, "detail.labels.kind" as MessageKey, "Kind"), kind]);
      const warehouse = row.warehouse;
      if (warehouse && typeof warehouse === "object") {
        const whName = pickString(warehouse as Record<string, unknown>, "name");
        const whCode = pickString(warehouse as Record<string, unknown>, "code");
        if (whName || whCode) {
          usedKeys.add("warehouseId");
          usedKeys.add("warehouse");
          summary.push([
            dl(translate, "detail.labels.warehouse" as MessageKey, "Warehouse"),
            [whCode, whName].filter(Boolean).join(" · "),
          ]);
        }
      }
      const bike = row.bike;
      const battery = row.battery;
      if (bike && typeof bike === "object") {
        const plate =
          pickString(bike as Record<string, unknown>, "plateNumber") ??
          pickString(bike as Record<string, unknown>, "chassisNumber");
        if (plate) {
          summary.push([dl(translate, "detail.labels.bike" as MessageKey, "Bike"), plate]);
        }
        pushDetailImage(
          bike as Record<string, unknown>,
          "image",
          dl(translate, "fields.keys.image" as MessageKey, "Photo"),
          new Set<string>(),
          images,
        );
      }
      if (battery && typeof battery === "object") {
        const serial = pickString(battery as Record<string, unknown>, "serialNumber");
        if (serial) {
          summary.push(["Battery", serial]);
        }
      }
      usedKeys.add("receivedAt");
      summary.push([dl(translate, "detail.labels.received" as MessageKey, "Received"), cellText(row.receivedAt)]);
      headingTitle = `Inventory · ${kind} #${idStr}`;
      description = "Warehouse stock waiting to be issued.";
      break;
    }
    default:
      headingTitle = `${resourceTitle} · ${idStr}`;
      description = `Details for this ${resourceTitle.toLowerCase()} record.`;
  }

  const rows = rawFiltered
    .filter(([key]) => !usedKeys.has(key))
    .map(
      ([key, value]) =>
        [formatFieldLabel(key, locale), formatDetailCellValue(key, value, cellText)] as [string, string],
    )
    .slice(0, 24);

  return {
    section,
    headingTitle,
    description,
    eyebrow:
      section === "stations" || section === "riders" || section === "owners" ? undefined : resourceTitle,
    summary,
    groups: groups.length > 0 ? groups : undefined,
    rows,
    images: images.length > 0 ? images : undefined,
    row: { ...row },
  };
}

const RIDER_DETAIL_HIDDEN_FIELD_KEYS = [
  "isActive",
  "roleId",
  "stationId",
  "type",
  "latitude",
  "longitude",
  "lat",
  "lng",
  "erasedAt",
] as const;

const OWNER_DETAIL_HIDDEN_FIELD_KEYS = [
  ...RIDER_DETAIL_HIDDEN_FIELD_KEYS,
  "userId",
  "directoryKind",
  "username",
  "firstName",
  "lastName",
  "nationalId",
  "lastLoginAt",
  "image",
] as const;

function isRelationOrMetaKey(key: string): boolean {
  return new Set([
    "passwordHash",
    "createdAt",
    "updatedAt",
    "transactions",
    "bikes",
    "cards",
    "permissions",
    "ledgerEntries",
    "readings",
    "wallet",
    "owner",
    "portalUser",
    "agent",
    "riderUser",
    "user",
    "role",
    "currentBattery",
    "station",
    "warehouse",
    "battery",
    "bike",
    "swapTransaction",
    "assignedStation",
    "fleetOwner",
    "operators",
    "batteries",
    "movements",
    "messages",
    "reporter",
    "damagedBy",
    "dismissedBy",
    "damagedAt",
    "dismissedAt",
    "damagedById",
    "dismissedById",
    "reporterId",
    "swapTransactionId",
  ]).has(key);
}
