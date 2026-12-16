"use client";

import { useT } from "../misc/locale";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { authFetch } from "@/lib/auth";
import { userMessageForNetwork, userMessageFromResponse } from "@/lib/api-errors";
import { type BatteryCreateAttachTarget } from "@/lib/battery-status";
import { DEFAULT_CURRENCY } from "@/lib/default-currency";
import { getDefaultCreatePassword } from "@/lib/default-password";
import {
  buildCreatePayload,
  getCreateConfig,
  isResourceSection,
  type CreateResourceConfig,
} from "@/lib/resource-create-config";
import { localizeCreateConfig } from "@/lib/i18n/localize";
import { emptyFileState, mergeUploadedFiles } from "@/lib/resource-form-files";
import type { Section } from "@/lib/nav";
import { PlacesLocationPicker } from "../misc/places-location-picker";
import { ResourceFormField } from "../form/resource-form-field";
import { ownerListSearchHaystack, ownerOptionLine, type OwnerListRow } from "@/lib/owner-list-format";
import { RECENT_PICKER_LIMIT, recentPickerOptions } from "@/lib/recent-picker";
import { STATION_LOCATION_FIELD_NAMES } from "@/lib/station-form-fields";
import { usersListPath } from "@/lib/users-list-query";
import { userDisplayName } from "@/lib/user-display";
import {
  buildProfilePatch,
  missingRequiredProfile,
  profileValuesFromUser,
  registrationProfileFields,
  userProfileIncomplete,
} from "@/lib/registration-profile";
import { patchStationSwapperAssignments } from "@/lib/patch-station-swappers";
import { PickerSelectionStatus } from "../misc/picker-selection-status";
import { SlideOverDrawer, type SlideOverDrawerTab } from "../misc/slide-over-drawer";
import { SwapperMultiPicker, selectedSwappersAssignedElsewhere } from "../misc/swapper-multi-picker";

type CreateResourceModalProps = {
  open: boolean;
  section: Section;
  onClose: () => void;
  onCreated?: (created?: Record<string, unknown>) => void;
  onError?: (message: string) => void;
  /** Inventory receive only: preselect the asset kind, and preselect + lock the warehouse. */
  inventoryDefaults?: { warehouseId?: number; kind?: "bike" | "battery" };
};

type RiderUserRow = AgentUserRow & {
  createdAt?: string | null;
};

type SwapperUserRow = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  createdAt?: string | null;
  stationId?: number | null;
  assignedStation?: { id: number; name: string; code: string } | null;
};

type AgentUserRow = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  nationalId?: string | null;
  address?: string | null;
  image?: string | null;
};

type ProfileDraft = {
  userId: number | null;
  values: Record<string, string>;
  photo: File | null;
};

const EMPTY_PROFILE_DRAFT: ProfileDraft = { userId: null, values: {}, photo: null };

type DirectoryRiderUserRow = AgentUserRow & {
  ownerId?: number | null;
};

type AgentListRow = {
  userId?: number | null;
};

type StationListRow = {
  id: number;
  code: string;
  name: string;
  status?: string;
  createdAt?: string | null;
};

type BikeCreateListRow = {
  id: number;
  plateNumber: string;
  serialNumber: string;
  model: string;
  status?: string;
  ownerId?: number | null;
  currentBatteryId?: number | null;
};

type SwapListUser = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string | null;
};

type SwapListRow = {
  id: number;
  status: string;
  createdAt?: string | null;
  user?: SwapListUser | null;
};

type OwnerBikeDraft = {
  plateNumber: string;
  serialNumber: string;
  model: string;
  chassisNumber: string;
};

function emptyOwnerBike(): OwnerBikeDraft {
  return { plateNumber: "", serialNumber: "", model: "", chassisNumber: "" };
}

function ownerBikeDraftHasAny(draft: OwnerBikeDraft): boolean {
  return [draft.plateNumber, draft.serialNumber, draft.model, draft.chassisNumber].some((v) => v.trim() !== "");
}

function buildOwnerBikesPayload(drafts: OwnerBikeDraft[]): Record<string, string>[] | null {
  const bikes: Record<string, string>[] = [];

  for (const draft of drafts) {
    if (!ownerBikeDraftHasAny(draft)) {
      continue;
    }
    const plateNumber = draft.plateNumber.trim();
    const serialNumber = draft.serialNumber.trim();
    const model = draft.model.trim();
    if (!plateNumber || !serialNumber || !model) {
      return null;
    }
    const bike: Record<string, string> = { plateNumber, serialNumber, model };
    const chassisNumber = draft.chassisNumber.trim();
    if (chassisNumber) {
      bike.chassisNumber = chassisNumber;
    }
    bikes.push(bike);
  }

  return bikes;
}

function emptyValues(config: CreateResourceConfig): Record<string, string> {
  const defaultPassword = getDefaultCreatePassword();
  return Object.fromEntries(
    config.fields.map((field) => [
      field.name,
      field.type === "password" ? defaultPassword : (field.defaultValue ?? ""),
    ]),
  );
}

function portalUserSearchHaystack(user: AgentUserRow): string {
  return [user.username, user.firstName, user.lastName, user.email, user.phone ?? "", String(user.id)]
    .join(" ")
    .toLowerCase();
}

function agentUserOptionLine(user: AgentUserRow, incompleteLabel?: string): string {
  const name = userDisplayName(user);
  const label = name.startsWith("Erased user #") ? name : name ? `${name} (@${user.username})` : `@${user.username}`;
  const contact = user.email ?? user.phone ?? "";
  const line = contact ? `${label} · ${contact}` : label;
  return incompleteLabel && userProfileIncomplete(user) ? `${line} · ${incompleteLabel}` : line;
}

function ownerCreateBodyFromPortalUser(user: AgentUserRow): Record<string, unknown> {
  const rawName = userDisplayName(user);
  const name =
    rawName.startsWith("Erased user #") || !rawName.trim() ? user.username : rawName.trim();
  const body: Record<string, unknown> = {
    userId: user.id,
    name,
  };
  if (user.email?.trim()) {
    body.email = user.email.trim();
  }
  if (user.phone?.trim()) {
    body.phone = user.phone.trim();
  }
  return body;
}

function riderUserOptionLine(user: RiderUserRow, incompleteLabel?: string): string {
  return agentUserOptionLine(user, incompleteLabel);
}

function stationOptionLine(station: StationListRow): string {
  const base = `${station.code} — ${station.name}`;
  return station.status && station.status !== "active" ? `${base} (${station.status})` : base;
}

function stationSearchHaystack(station: StationListRow): string {
  return [station.code, station.name, station.status ?? "", String(station.id)].join(" ").toLowerCase();
}

function bikeEligibleForFleetAttach(bike: BikeCreateListRow): boolean {
  return bike.ownerId != null && bike.currentBatteryId == null;
}

function bikeCreateOptionLine(bike: BikeCreateListRow): string {
  const status =
    bike.status && bike.status !== "available" ? ` · ${bike.status.replace(/_/g, " ")}` : "";
  return `${bike.id} · ${bike.plateNumber} — ${bike.model} · ${bike.serialNumber}${status}`;
}

type InventoryReceiveKind = "bike" | "battery";

type WarehouseListRow = {
  id: number;
  name: string;
  code?: string;
  status?: string;
};

const INVENTORY_BIKE_ONLY_FIELDS = new Set(["plateNumber", "chassisNumber", "image"]);
const INVENTORY_BATTERY_ONLY_FIELDS = new Set(["manufacturer", "batteryType", "capacity", "soc"]);

function inventoryReceiveKind(values: Record<string, string>): InventoryReceiveKind {
  return values.kind?.trim() === "battery" ? "battery" : "bike";
}

function inventoryFieldVisible(fieldName: string, kind: InventoryReceiveKind): boolean {
  if (fieldName === "kind") {
    return false;
  }
  if (INVENTORY_BIKE_ONLY_FIELDS.has(fieldName)) {
    return kind === "bike";
  }
  if (INVENTORY_BATTERY_ONLY_FIELDS.has(fieldName)) {
    return kind === "battery";
  }
  return true;
}

function warehouseOptionLine(warehouse: WarehouseListRow): string {
  const base = warehouse.code ? `${warehouse.code} — ${warehouse.name}` : warehouse.name;
  return warehouse.status && warehouse.status !== "active" ? `${base} (${warehouse.status})` : base;
}

function bikeCreateSearchHaystack(bike: BikeCreateListRow): string {
  return [
    String(bike.id),
    bike.plateNumber,
    bike.serialNumber,
    bike.model,
    bike.status ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

function swapRiderLabel(user: SwapListUser | null | undefined, unknownRider: string): string {
  if (!user) {
    return unknownRider;
  }
  const name = userDisplayName(user);
  if (name.startsWith("Erased user #")) {
    return name;
  }
  return name ? `${name} (@${user.username})` : `@${user.username}`;
}

function swapOptionLine(swap: SwapListRow, unknownRider: string): string {
  const rider = swapRiderLabel(swap.user, unknownRider);
  const phone = swap.user?.phone?.trim();
  const contact = phone || swap.user?.email?.trim() || "";
  const status = swap.status.replace(/_/g, " ");
  const riderPart = contact ? `${rider} · ${contact}` : rider;
  return `#${swap.id} · ${riderPart} · ${status}`;
}

function swapSearchHaystack(swap: SwapListRow): string {
  const user = swap.user;
  return [
    String(swap.id),
    swap.status,
    user?.username ?? "",
    user?.firstName ?? "",
    user?.lastName ?? "",
    user?.email ?? "",
    user?.phone ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

export function CreateResourceModal({
  open,
  section,
  onClose,
  onCreated,
  onError,
  inventoryDefaults,
}: CreateResourceModalProps) {
  const lockedWarehouseId = section === "inventory" ? (inventoryDefaults?.warehouseId ?? null) : null;
  const defaultInventoryKind = section === "inventory" ? inventoryDefaults?.kind : undefined;
  const t = useT();
  const config = useMemo(() => {
    const raw = getCreateConfig(section);
    return raw ? localizeCreateConfig(raw, t) : null;
  }, [section, t]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [walletOwnerId, setWalletOwnerId] = useState<number | null>(null);
  const [walletOwnerSearch, setWalletOwnerSearch] = useState("");
  const [walletOwners, setWalletOwners] = useState<OwnerListRow[]>([]);
  const [loadingWalletUsers, setLoadingWalletUsers] = useState(false);
  const [agentUserId, setAgentUserId] = useState<number | null>(null);
  const [agentUserSearch, setAgentUserSearch] = useState("");
  const [agentUsers, setAgentUsers] = useState<AgentUserRow[]>([]);
  const [loadingAgentUsers, setLoadingAgentUsers] = useState(false);
  const [ownerPortalUserId, setOwnerPortalUserId] = useState<number | null>(null);
  const [ownerPortalUserSearch, setOwnerPortalUserSearch] = useState("");
  const [ownerPortalUsers, setOwnerPortalUsers] = useState<AgentUserRow[]>([]);
  const [loadingOwnerPortalUsers, setLoadingOwnerPortalUsers] = useState(false);
  const [directoryRiderUserId, setDirectoryRiderUserId] = useState<number | null>(null);
  const [directoryRiderUserSearch, setDirectoryRiderUserSearch] = useState("");
  const [directoryRiderUsers, setDirectoryRiderUsers] = useState<DirectoryRiderUserRow[]>([]);
  const [loadingDirectoryRiderUsers, setLoadingDirectoryRiderUsers] = useState(false);
  const [registerOwnerFleet, setRegisterOwnerFleet] = useState(false);
  /** Owner also rides their own fleet's bikes (owner-operator): listed under Riders, swaps paid by the fleet. */
  const [ownerIsRider, setOwnerIsRider] = useState(false);
  const [ownerBikes, setOwnerBikes] = useState<OwnerBikeDraft[]>([emptyOwnerBike()]);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  /**
   * Profile gaps (phone, national ID, address, photo) filled in while registering an agent, owner or rider.
   * Keyed by user id so picking another account starts from that account's own values.
   */
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(EMPTY_PROFILE_DRAFT);
  /** Receiving a bike: issue it straight to the fleet owner picked on the Assignment tab. */
  const [bikeIssueToOwner, setBikeIssueToOwner] = useState(false);
  const [userStationId, setUserStationId] = useState<number | null>(null);
  const [userStationSearch, setUserStationSearch] = useState("");
  const [userStations, setUserStations] = useState<StationListRow[]>([]);
  const [loadingUserStations, setLoadingUserStations] = useState(false);
  const [stationSwapperIds, setStationSwapperIds] = useState<Set<number>>(() => new Set());
  const [stationSwapperMoveConfirmed, setStationSwapperMoveConfirmed] = useState(false);
  const [stationSwappers, setStationSwappers] = useState<SwapperUserRow[]>([]);
  const [loadingStationSwappers, setLoadingStationSwappers] = useState(false);
  const [incidentSwapId, setIncidentSwapId] = useState<number | null>(null);
  const [incidentSwapSearch, setIncidentSwapSearch] = useState("");
  const [incidentSwaps, setIncidentSwaps] = useState<SwapListRow[]>([]);
  const [loadingIncidentSwaps, setLoadingIncidentSwaps] = useState(false);
  const [batteryAttachTarget, setBatteryAttachTarget] = useState<BatteryCreateAttachTarget>("inventory");
  const [batteryCreateStationId, setBatteryCreateStationId] = useState<number | null>(null);
  const [batteryCreateStationSearch, setBatteryCreateStationSearch] = useState("");
  const [batteryCreateStations, setBatteryCreateStations] = useState<StationListRow[]>([]);
  const [loadingBatteryCreateStations, setLoadingBatteryCreateStations] = useState(false);
  const [batteryCreateBikeId, setBatteryCreateBikeId] = useState<number | null>(null);
  const [batteryCreateBikeSearch, setBatteryCreateBikeSearch] = useState("");
  const [batteryCreateBikes, setBatteryCreateBikes] = useState<BikeCreateListRow[]>([]);
  const [loadingBatteryCreateBikes, setLoadingBatteryCreateBikes] = useState(false);
  const [inventoryWarehouseId, setInventoryWarehouseId] = useState<number | null>(null);
  const [inventoryWarehouses, setInventoryWarehouses] = useState<WarehouseListRow[]>([]);
  const [loadingInventoryWarehouses, setLoadingInventoryWarehouses] = useState(false);
  const [drawerTab, setDrawerTab] = useState("details");
  /** Receiving a battery into the warehouse can also issue it straight to a station or fleet bike. */
  const inventoryReceivesBattery = section === "inventory" && inventoryReceiveKind(values) === "battery";
  const inventoryReceivesBike = section === "inventory" && inventoryReceiveKind(values) === "bike";

  const drawerTabs = useMemo((): SlideOverDrawerTab[] => {
    if (inventoryReceivesBike && bikeIssueToOwner) {
      return [
        { id: "details", label: t("create.drawer.tab.bikeDetails") },
        { id: "assignment", label: t("create.drawer.tab.assignment") },
      ];
    }
    if (section === "agents") {
      return [
        { id: "details", label: t("create.drawer.tab.account") },
        { id: "profile", label: t("create.drawer.tab.profile") },
      ];
    }
    if (section === "owners") {
      return [
        { id: "details", label: t("create.drawer.tab.ownerDetails") },
        { id: "profile", label: t("create.drawer.tab.profile") },
        { id: "fleet", label: t("create.drawer.tab.fleetBikes") },
      ];
    }
    if (section === "riders") {
      return [
        { id: "details", label: t("create.drawer.tab.assignment") },
        { id: "profile", label: t("create.drawer.tab.profile") },
      ];
    }
    if (section === "stations") {
      return [
        { id: "details", label: t("create.drawer.tab.stationDetails") },
        { id: "location", label: t("create.drawer.tab.location") },
        { id: "swapper", label: t("create.drawer.tab.assignSwapper") },
      ];
    }
    if (section === "users") {
      const tabs: SlideOverDrawerTab[] = [{ id: "details", label: t("create.drawer.tab.account") }];
      const accountType = values.type?.trim();
      if (accountType === "swapper") {
        tabs.push({ id: "station", label: t("create.drawer.tab.station") });
      }
      return tabs;
    }
    if (section === "incidents") {
      return [
        { id: "details", label: t("create.drawer.tab.incidentDetails") },
        { id: "swap", label: t("create.drawer.tab.relatedSwap") },
      ];
    }
    if (inventoryReceivesBattery && (batteryAttachTarget === "station" || batteryAttachTarget === "bike")) {
      return [
        { id: "details", label: t("create.drawer.tab.batteryDetails") },
        { id: "attach", label: t("create.drawer.tab.attachTarget") },
      ];
    }
    return [];
  }, [
    batteryAttachTarget,
    bikeIssueToOwner,
    inventoryReceivesBattery,
    inventoryReceivesBike,
    section,
    t,
    values.type,
  ]);

  const useDrawerTabs =
    section === "users" || section === "riders"
      ? true
      : section === "incidents" || section === "inventory"
        ? drawerTabs.length > 1
        : drawerTabs.length > 0;

  useEffect(() => {
    const cfg = getCreateConfig(section);
    if (open && cfg) {
      const initial = section === "riders" || section === "owners" ? {} : emptyValues(cfg);
      if (defaultInventoryKind) {
        initial.kind = defaultInventoryKind;
      }
      setValues(initial);
      setFiles(emptyFileState(cfg.fields));
      setProfileDraft(EMPTY_PROFILE_DRAFT);
      setError(null);
      setOwnerPortalUserId(null);
      setOwnerPortalUserSearch("");
      setDirectoryRiderUserId(null);
      setDirectoryRiderUserSearch("");
      setWalletOwnerId(null);
      setWalletOwnerSearch("");
      setAgentUserId(null);
      setAgentUserSearch("");
      setRegisterOwnerFleet(false);
      setOwnerIsRider(false);
      setOwnerBikes([emptyOwnerBike()]);
      setBikeIssueToOwner(false);
      setUserStationId(null);
      setUserStationSearch("");
      setStationSwapperIds(new Set());
      setStationSwapperMoveConfirmed(false);
      setIncidentSwapId(null);
      setIncidentSwapSearch("");
      setBatteryAttachTarget("inventory");
      setBatteryCreateStationId(null);
      setBatteryCreateStationSearch("");
      setBatteryCreateBikeId(null);
      setBatteryCreateBikeSearch("");
      setInventoryWarehouseId(lockedWarehouseId);
      setInventoryWarehouses([]);
      setDrawerTab("details");
    }
  }, [open, section, lockedWarehouseId, defaultInventoryKind]);

  useEffect(() => {
    if (!open || section !== "inventory") {
      return;
    }
    if (!inventoryReceivesBattery && batteryAttachTarget !== "inventory") {
      // Switched the asset type back to bike: bikes are only received into the warehouse here.
      setBatteryAttachTarget("inventory");
      return;
    }
    if (batteryAttachTarget === "inventory") {
      setBatteryCreateStationId(null);
      setBatteryCreateBikeId(null);
      return;
    }
    setDrawerTab("attach");
  }, [batteryAttachTarget, inventoryReceivesBattery, open, section]);

  useEffect(() => {
    if (!open || section !== "inventory" || drawerTab === "details") {
      return;
    }
    if (!drawerTabs.some((tab) => tab.id === drawerTab)) {
      setDrawerTab("details");
    }
  }, [drawerTab, drawerTabs, open, section]);

  useEffect(() => {
    if (!open || !inventoryReceivesBattery || batteryAttachTarget !== "station") {
      return;
    }

    let active = true;
    setLoadingBatteryCreateStations(true);

    const load = async () => {
      try {
        const response = await authFetch("/stations");
        if (!response.ok) {
          if (active) {
            setBatteryCreateStations([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        setBatteryCreateStations(Array.isArray(data) ? (data as StationListRow[]) : []);
        setError(null);
      } catch {
        if (active) {
          setBatteryCreateStations([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingBatteryCreateStations(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [batteryAttachTarget, inventoryReceivesBattery, open]);

  useEffect(() => {
    if (!open || !inventoryReceivesBattery || batteryAttachTarget !== "bike") {
      return;
    }

    let active = true;
    setLoadingBatteryCreateBikes(true);

    const load = async () => {
      try {
        const response = await authFetch("/bikes");
        if (!response.ok) {
          if (active) {
            setBatteryCreateBikes([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        const rows = Array.isArray(data) ? (data as BikeCreateListRow[]) : [];
        if (active) {
          setBatteryCreateBikes(rows.filter(bikeEligibleForFleetAttach));
          setError(null);
        }
      } catch {
        if (active) {
          setBatteryCreateBikes([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingBatteryCreateBikes(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [batteryAttachTarget, inventoryReceivesBattery, open]);

  useEffect(() => {
    if (!open || section !== "users") {
      return;
    }
    const accountType = values.type?.trim();
    if (drawerTab === "station" && accountType !== "swapper") {
      setDrawerTab("details");
    }
    if (accountType !== "swapper") {
      setUserStationId(null);
      setUserStationSearch("");
    }
  }, [drawerTab, open, section, values.type]);

  useEffect(() => {
    if (!open || section !== "owners") {
      return;
    }

    let active = true;
    setLoadingOwnerPortalUsers(true);

    const load = async () => {
      try {
        const [usersRes, ownersRes] = await Promise.all([
          authFetch(usersListPath("owner")),
          authFetch("/owners"),
        ]);
        if (!usersRes.ok) {
          if (active) {
            setOwnerPortalUsers([]);
            setError(await userMessageFromResponse("load", usersRes));
          }
          return;
        }
        const usersRaw = (await usersRes.json()) as unknown;
        const users = Array.isArray(usersRaw) ? (usersRaw as AgentUserRow[]) : [];
        let linkedIds = new Set<number>();
        if (ownersRes.ok) {
          const ownersRaw = (await ownersRes.json()) as unknown;
          if (Array.isArray(ownersRaw)) {
            linkedIds = new Set(
              (ownersRaw as { userId?: number | null }[])
                .map((row) => row.userId)
                .filter((id): id is number => typeof id === "number"),
            );
          }
        }
        if (!active) {
          return;
        }
        setOwnerPortalUsers(users.filter((user) => !linkedIds.has(user.id)));
        setError(null);
      } catch {
        if (active) {
          setOwnerPortalUsers([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingOwnerPortalUsers(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== "riders") {
      return;
    }

    let active = true;
    setLoadingDirectoryRiderUsers(true);

    const load = async () => {
      try {
        // Candidates are rider accounts still waiting for registration.
        const response = await authFetch(usersListPath("rider", { registered: false }));
        if (!response.ok) {
          if (active) {
            setDirectoryRiderUsers([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        const users = Array.isArray(data) ? (data as DirectoryRiderUserRow[]) : [];
        if (!active) {
          return;
        }
        setDirectoryRiderUsers(users);
        setError(null);
      } catch {
        if (active) {
          setDirectoryRiderUsers([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingDirectoryRiderUsers(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== "riders") {
      return;
    }

    let active = true;
    setLoadingWalletUsers(true);

    const load = async () => {
      try {
        const response = await authFetch("/owners");
        if (!response.ok) {
          if (active) {
            setWalletOwners([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        setWalletOwners(Array.isArray(data) ? (data as OwnerListRow[]) : []);
        setError(null);
      } catch {
        if (active) {
          setWalletOwners([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingWalletUsers(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (
      !open ||
      !inventoryReceivesBike
    ) {
      return;
    }

    let active = true;
    setLoadingWalletUsers(true);

    const load = async () => {
      try {
        const response = await authFetch("/owners");
        if (!response.ok) {
          if (active) {
            setWalletOwners([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        setWalletOwners(Array.isArray(data) ? (data as OwnerListRow[]) : []);
        setError(null);
      } catch {
        if (active) {
          setWalletOwners([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingWalletUsers(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [inventoryReceivesBike, open, section]);

  useEffect(() => {
    if (!open || section !== "users") {
      return;
    }

    let active = true;
    setLoadingUserStations(true);

    const load = async () => {
      try {
        const response = await authFetch("/stations");
        if (!response.ok) {
          if (active) {
            setUserStations([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        setUserStations(Array.isArray(data) ? (data as StationListRow[]) : []);
        setError(null);
      } catch {
        if (active) {
          setUserStations([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingUserStations(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== "stations") {
      return;
    }

    let active = true;
    setLoadingStationSwappers(true);

    const load = async () => {
      try {
        const response = await authFetch(usersListPath("swapper"));
        if (!response.ok) {
          if (active) {
            setStationSwappers([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        setStationSwappers(Array.isArray(data) ? (data as SwapperUserRow[]) : []);
        setError(null);
      } catch {
        if (active) {
          setStationSwappers([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingStationSwappers(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== "incidents") {
      return;
    }

    let active = true;
    setLoadingIncidentSwaps(true);

    const load = async () => {
      try {
        const response = await authFetch("/swaps");
        if (!response.ok) {
          if (active) {
            setIncidentSwaps([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        const rows = Array.isArray(data) ? (data as SwapListRow[]) : [];
        setIncidentSwaps(rows.filter((row) => row.status !== "cancelled" && row.status !== "reversed"));
        setError(null);
      } catch {
        if (active) {
          setIncidentSwaps([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingIncidentSwaps(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== "inventory") {
      return;
    }

    let active = true;
    setLoadingInventoryWarehouses(true);

    const load = async () => {
      try {
        const response = await authFetch("/warehouses");
        if (!response.ok) {
          if (active) {
            setInventoryWarehouses([]);
            setError(await userMessageFromResponse("load", response));
          }
          return;
        }
        const data = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
        const warehouses = rows
          .filter((row) => typeof row.id === "number")
          .map((row) => ({
            id: row.id as number,
            name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : `#${row.id}`,
            code: typeof row.code === "string" ? row.code : undefined,
            status: typeof row.status === "string" ? row.status : undefined,
          }))
          .filter((row) => row.status !== "inactive");
        setInventoryWarehouses(warehouses);
        setError(null);
      } catch {
        if (active) {
          setInventoryWarehouses([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingInventoryWarehouses(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== "agents") {
      return;
    }

    let active = true;
    setLoadingAgentUsers(true);

    const load = async () => {
      try {
        const [usersRes, agentsRes] = await Promise.all([
          authFetch(usersListPath("agent")),
          authFetch("/agents"),
        ]);
        if (!usersRes.ok) {
          if (active) {
            setAgentUsers([]);
            setError(await userMessageFromResponse("load", usersRes));
          }
          return;
        }
        const usersRaw = (await usersRes.json()) as unknown;
        const users = Array.isArray(usersRaw) ? (usersRaw as AgentUserRow[]) : [];
        let linkedIds = new Set<number>();
        if (agentsRes.ok) {
          const agentsRaw = (await agentsRes.json()) as unknown;
          if (Array.isArray(agentsRaw)) {
            linkedIds = new Set(
              (agentsRaw as AgentListRow[])
                .map((row) => row.userId)
                .filter((id): id is number => typeof id === "number"),
            );
          }
        }
        if (!active) {
          return;
        }
        setAgentUsers(users.filter((user) => !linkedIds.has(user.id)));
        setError(null);
      } catch {
        if (active) {
          setAgentUsers([]);
          setError(userMessageForNetwork("load"));
        }
      } finally {
        if (active) {
          setLoadingAgentUsers(false);
        }
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [open, section]);

  const filteredWalletOwners = useMemo(() => {
    return recentPickerOptions(
      walletOwners,
      walletOwnerSearch,
      walletOwnerId,
      (owner, needle) => ownerListSearchHaystack(owner).includes(needle),
      inventoryReceivesBike,
    );
  }, [inventoryReceivesBike, walletOwnerId, walletOwnerSearch, walletOwners]);

  const selectedWalletOwner = useMemo(
    () => (walletOwnerId != null ? walletOwners.find((o) => o.id === walletOwnerId) : undefined),
    [walletOwnerId, walletOwners],
  );

  const filteredUserStations = useMemo(
    () =>
      recentPickerOptions(
        userStations,
        userStationSearch,
        userStationId,
        (station, needle) => stationSearchHaystack(station).includes(needle),
        true,
      ),
    [userStationId, userStationSearch, userStations],
  );

  const selectedUserStation = useMemo(
    () => (userStationId != null ? userStations.find((station) => station.id === userStationId) : undefined),
    [userStationId, userStations],
  );

  const filteredIncidentSwaps = useMemo(
    () =>
      recentPickerOptions(
        incidentSwaps,
        incidentSwapSearch,
        incidentSwapId,
        (swap, needle) => swapSearchHaystack(swap).includes(needle),
        true,
      ),
    [incidentSwapId, incidentSwapSearch, incidentSwaps],
  );

  const selectedIncidentSwap = useMemo(
    () => (incidentSwapId != null ? incidentSwaps.find((swap) => swap.id === incidentSwapId) : undefined),
    [incidentSwapId, incidentSwaps],
  );

  const filteredBatteryCreateStations = useMemo(
    () =>
      recentPickerOptions(
        batteryCreateStations,
        batteryCreateStationSearch,
        batteryCreateStationId,
        (station, needle) => stationSearchHaystack(station).includes(needle),
        true,
      ),
    [batteryCreateStationId, batteryCreateStationSearch, batteryCreateStations],
  );

  const selectedBatteryCreateStation = useMemo(
    () =>
      batteryCreateStationId != null
        ? batteryCreateStations.find((station) => station.id === batteryCreateStationId)
        : undefined,
    [batteryCreateStationId, batteryCreateStations],
  );

  const filteredBatteryCreateBikes = useMemo(
    () =>
      recentPickerOptions(
        batteryCreateBikes,
        batteryCreateBikeSearch,
        batteryCreateBikeId,
        (bike, needle) => bikeCreateSearchHaystack(bike).includes(needle),
        true,
      ),
    [batteryCreateBikeId, batteryCreateBikeSearch, batteryCreateBikes],
  );

  const selectedBatteryCreateBike = useMemo(
    () =>
      batteryCreateBikeId != null
        ? batteryCreateBikes.find((bike) => bike.id === batteryCreateBikeId)
        : undefined,
    [batteryCreateBikeId, batteryCreateBikes],
  );

  const filteredAgentUsers = useMemo(() => {
    const needle = agentUserSearch.trim().toLowerCase();
    if (!needle) {
      return agentUsers;
    }
    return agentUsers.filter((user) => portalUserSearchHaystack(user).includes(needle));
  }, [agentUserSearch, agentUsers]);

  const filteredOwnerPortalUsers = useMemo(() => {
    const needle = ownerPortalUserSearch.trim().toLowerCase();
    if (!needle) {
      return ownerPortalUsers;
    }
    return ownerPortalUsers.filter((user) => portalUserSearchHaystack(user).includes(needle));
  }, [ownerPortalUserSearch, ownerPortalUsers]);

  const filteredDirectoryRiderUsers = useMemo(() => {
    const needle = directoryRiderUserSearch.trim().toLowerCase();
    if (!needle) {
      return directoryRiderUsers;
    }
    return directoryRiderUsers.filter((user) => portalUserSearchHaystack(user).includes(needle));
  }, [directoryRiderUserSearch, directoryRiderUsers]);

  const selectedAgentUser = useMemo(
    () => (agentUserId != null ? agentUsers.find((user) => user.id === agentUserId) : undefined),
    [agentUserId, agentUsers],
  );

  const selectedOwnerPortalUser = useMemo(
    () =>
      ownerPortalUserId != null
        ? ownerPortalUsers.find((user) => user.id === ownerPortalUserId)
        : undefined,
    [ownerPortalUserId, ownerPortalUsers],
  );

  const selectedDirectoryRiderUser = useMemo(
    () =>
      directoryRiderUserId != null
        ? directoryRiderUsers.find((user) => user.id === directoryRiderUserId)
        : undefined,
    [directoryRiderUserId, directoryRiderUsers],
  );

  /** The existing account being registered as an agent, owner or rider (drives the Profile tab). */
  const registrationUser: AgentUserRow | undefined =
    section === "agents"
      ? selectedAgentUser
      : section === "owners"
        ? selectedOwnerPortalUser
        : section === "riders"
          ? selectedDirectoryRiderUser
          : undefined;

  const registrationUserId = registrationUser?.id ?? null;
  const profileDraftCurrent = registrationUserId !== null && profileDraft.userId === registrationUserId;
  const profileValues: Record<string, string> = {
    ...profileValuesFromUser(registrationUser),
    ...(profileDraftCurrent ? profileDraft.values : {}),
  };
  const profilePhoto = profileDraftCurrent ? profileDraft.photo : null;

  const updateProfileDraft = (change: Partial<Omit<ProfileDraft, "userId">>) => {
    if (registrationUserId === null) {
      return;
    }
    setProfileDraft((prev) => {
      const base =
        prev.userId === registrationUserId ? prev : { ...EMPTY_PROFILE_DRAFT, userId: registrationUserId };
      return { ...base, ...change, values: { ...base.values, ...change.values } };
    });
  };

  const profileFields = useMemo(() => registrationProfileFields(t), [t]);

  const onStationPlaceSelected = useCallback(
    (place: { address: string; latitude: number; longitude: number }) => {
      setValues((prev) => ({
        ...prev,
        address: place.address,
        latitude: String(place.latitude),
        longitude: String(place.longitude),
      }));
    },
    [],
  );

  if (!config) {
    return null;
  }

  const bikeOwnerPicker = inventoryReceivesBike && bikeIssueToOwner;
  const directoryRiderFleetPicker = config.section === "riders";
  const userCreateAccountType = config.section === "users" ? values.type?.trim() ?? "" : "";
  const userCreateAccountTypeChosen = userCreateAccountType !== "";
  const userCreateIsSwapper = config.section === "users" && userCreateAccountType === "swapper";

  const submitDisabled =
    saving ||
    (config.section === "users" && !userCreateAccountTypeChosen) ||
    (bikeOwnerPicker && loadingWalletUsers) ||
    (config.section === "agents" && (agentUserId === null || loadingAgentUsers)) ||
    (config.section === "riders" &&
      (directoryRiderUserId === null ||
        walletOwnerId === null ||
        loadingDirectoryRiderUsers ||
        loadingWalletUsers)) ||
    (config.section === "owners" && (ownerPortalUserId === null || loadingOwnerPortalUsers));

  type ProfileSaveResult =
    | { ok: true; user: AgentUserRow; row?: Record<string, unknown> }
    | { ok: false };

  /**
   * PATCHes the selected account with changed profile fields (plus `extra`, e.g. the rider's fleet),
   * then updates the in-memory picker row so a retry after a later failure does not re-send them.
   */
  const saveRegistrationProfile = async (
    user: AgentUserRow | undefined,
    extra: Record<string, unknown> = {},
  ): Promise<ProfileSaveResult> => {
    if (!user) {
      return { ok: false };
    }
    let patch: Record<string, unknown>;
    try {
      patch = { ...(await buildProfilePatch(user, profileValues, profilePhoto)), ...extra };
    } catch (uploadError) {
      const message =
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : userMessageForNetwork("create");
      setError(message);
      onError?.(message);
      setDrawerTab("profile");
      return { ok: false };
    }
    if (Object.keys(patch).length === 0) {
      return { ok: true, user };
    }
    const response = await authFetch(`/users/${user.id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    if (!response.ok) {
      const message = await userMessageFromResponse("create", response);
      setError(message);
      onError?.(message);
      if (Object.keys(patch).some((key) => !(key in extra))) {
        setDrawerTab("profile");
      }
      return { ok: false };
    }
    let row: Record<string, unknown> | undefined;
    try {
      const data: unknown = await response.json();
      if (data !== null && typeof data === "object" && !Array.isArray(data)) {
        row = data as Record<string, unknown>;
      }
    } catch {
      row = undefined;
    }
    const updated: AgentUserRow = { ...user, ...(row as Partial<AgentUserRow> | undefined) };
    const replace = <T extends AgentUserRow>(rows: T[]): T[] =>
      rows.map((existing) => (existing.id === updated.id ? { ...existing, ...updated } : existing));
    setAgentUsers(replace);
    setOwnerPortalUsers(replace);
    setDirectoryRiderUsers(replace);
    setProfileDraft((prev) => (prev.userId === updated.id ? { ...prev, photo: null } : prev));
    return { ok: true, user: updated, row };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    if (
      config.section === "stations" &&
      !stationSwapperMoveConfirmed &&
      selectedSwappersAssignedElsewhere(stationSwappers, stationSwapperIds, null).length > 0
    ) {
      setError(t("create.error.confirmSwapperMove"));
      setDrawerTab("swapper");
      setSaving(false);
      return;
    }

    if (config.section === "agents") {
      if (agentUserId === null) {
        setError(t("create.error.selectAgentUser"));
        setSaving(false);
        return;
      }
    }

    const ownerRegistration = config.section === "owners";
    if (ownerRegistration) {
      if (ownerPortalUserId === null || !selectedOwnerPortalUser) {
        setError(t("create.error.selectOwnerPortalUser"));
        setSaving(false);
        return;
      }
    }

    if (bikeOwnerPicker && walletOwnerId === null) {
      setError(t("create.error.selectFleetOwner"));
      setDrawerTab("assignment");
      setSaving(false);
      return;
    }

    if (inventoryReceivesBattery && batteryAttachTarget === "station" && batteryCreateStationId === null) {
      setError(t("create.error.selectAttachStation"));
      setDrawerTab("attach");
      setSaving(false);
      return;
    }

    if (inventoryReceivesBattery && batteryAttachTarget === "bike" && batteryCreateBikeId === null) {
      setError(t("create.error.selectAttachBike"));
      setDrawerTab("attach");
      setSaving(false);
      return;
    }

    if (registrationUser) {
      const missing = missingRequiredProfile(profileValues);
      if (missing.length > 0) {
        const labels = profileFields
          .filter((field) => (missing as string[]).includes(field.name))
          .map((field) => field.label);
        setError(t("create.error.profileIncomplete", { fields: labels.join(", ") }));
        setDrawerTab("profile");
        setSaving(false);
        return;
      }
    }

    if (config.section === "riders") {
      if (directoryRiderUserId === null) {
        setError(t("create.error.selectDirectoryRider"));
        setSaving(false);
        return;
      }
      if (walletOwnerId === null) {
        setError(t("create.error.selectDirectoryFleetOwner"));
        setSaving(false);
        return;
      }
      try {
        const saved = await saveRegistrationProfile(registrationUser);
        if (!saved.ok) {
          return;
        }
        const response = await authFetch("/users/riders", {
          method: "POST",
          body: JSON.stringify({ userId: directoryRiderUserId, ownerId: walletOwnerId }),
        });
        if (!response.ok) {
          const message = await userMessageFromResponse("create", response);
          setError(message);
          onError?.(message);
          return;
        }
        let created: Record<string, unknown> | undefined;
        try {
          const data: unknown = await response.json();
          if (data !== null && typeof data === "object" && !Array.isArray(data)) {
            created = data as Record<string, unknown>;
          }
        } catch {
          created = undefined;
        }
        onCreated?.(created);
        onClose();
      } catch {
        const message = userMessageForNetwork("create");
        setError(message);
        onError?.(message);
      } finally {
        setSaving(false);
      }
      return;
    }

    let ownerBikesPayload: Record<string, string>[] | undefined;
    const registerOwnerFleetNow = registerOwnerFleet && config.section === "owners";
    if (registerOwnerFleetNow) {
      const bikes = buildOwnerBikesPayload(ownerBikes);
      if (bikes === null) {
        setError(t("create.error.fleetBikeFields"));
        setSaving(false);
        return;
      }
      if (bikes.length === 0) {
        setError(t("create.error.fleetBikeMin"));
        setSaving(false);
        return;
      }
      ownerBikesPayload = bikes;
    }

    try {
      let body: Record<string, unknown>;

      let profileUser = registrationUser;
      if (registrationUser && (config.section === "agents" || ownerRegistration)) {
        const saved = await saveRegistrationProfile(registrationUser);
        if (!saved.ok) {
          return;
        }
        profileUser = saved.user;
      }

      if (config.section === "inventory") {
        const kind = inventoryReceiveKind(values);
        if (inventoryWarehouseId === null) {
          setError(t("create.inventory.chooseWarehouse"));
          setSaving(false);
          return;
        }
        body = buildCreatePayload(config, values);
        body.warehouseId = inventoryWarehouseId;
        if (kind === "bike") {
          if (!String(body.plateNumber ?? "").trim() || !String(body.model ?? "").trim()) {
            setError(t("create.error.bikePlateModel"));
            setSaving(false);
            return;
          }
        } else if (!String(body.serialNumber ?? "").trim() || !String(body.model ?? "").trim()) {
          setError(t("create.error.batterySerial"));
          setSaving(false);
          return;
        }
        delete body.kind;
        if (kind === "bike") {
          for (const name of INVENTORY_BATTERY_ONLY_FIELDS) {
            delete body[name];
          }
        } else {
          for (const name of INVENTORY_BIKE_ONLY_FIELDS) {
            delete body[name];
          }
        }
      } else if (config.section === "agents") {
        body = { userId: agentUserId };
        body.currency = DEFAULT_CURRENCY;
      } else if (config.section === "owners") {
        body = ownerCreateBodyFromPortalUser(profileUser ?? selectedOwnerPortalUser!);
        if (ownerIsRider) {
          body.isRider = true;
        }
        if (ownerBikesPayload?.length) {
          body.bikes = ownerBikesPayload;
        }
      } else if (config.section === "users") {
        body = buildCreatePayload(config, values);
        if (userCreateIsSwapper && userStationId !== null) {
          body.stationId = userStationId;
        }
      } else if (config.section === "incidents") {
        body = buildCreatePayload(config, values);
        if (incidentSwapId !== null) {
          body.swapTransactionId = incidentSwapId;
        }
      } else {
        body = buildCreatePayload(config, values);
      }

      if (isResourceSection(config.section)) {
        await mergeUploadedFiles(config.section, config.fields, files, body);
      }
      if (inventoryReceivesBattery) {
        delete body.image;
      }

      let postPath = config.apiPath;
      if (config.section === "inventory") {
        const kind = values.kind?.trim() === "battery" ? "battery" : "bike";
        postPath = kind === "battery" ? "/inventory/receive/battery" : "/inventory/receive/bike";
      }

      const response = await authFetch(postPath, {
        method: "POST",
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const message = await userMessageFromResponse("create", response);
        setError(message);
        onError?.(message);
        return;
      }

      let created: Record<string, unknown> | undefined;
      try {
        const data: unknown = await response.json();
        if (data !== null && typeof data === "object" && !Array.isArray(data)) {
          created = data as Record<string, unknown>;
        }
      } catch {
        created = undefined;
      }

      if (config.section === "stations" && stationSwapperIds.size > 0 && created?.id != null) {
        const newStationId = Number(created.id);
        if (!Number.isNaN(newStationId)) {
          const assignResult = await patchStationSwapperAssignments({
            stationId: newStationId,
            initialIds: new Set(),
            nextIds: stationSwapperIds,
          });
          if (!assignResult.ok) {
            const detail = t("create.error.stationCreatedSwapperAssign");
            const message = assignResult.message;
            setError(message ? `${detail} ${message}` : detail);
            onCreated?.(created);
            onError?.(detail);
            return;
          }
        }
      }

      if (bikeOwnerPicker && walletOwnerId !== null && created?.id != null) {
        const inventoryItemId = Number(created.id);
        if (!Number.isNaN(inventoryItemId)) {
          const issueResponse = await authFetch(`/inventory/${inventoryItemId}/issue/bike`, {
            method: "POST",
            body: JSON.stringify({ ownerId: walletOwnerId }),
          });
          if (!issueResponse.ok) {
            // The bike is received (in warehouse stock); only the issue step failed.
            const message = await userMessageFromResponse("create", issueResponse);
            const detail = t("create.error.bikeReceivedIssueFailed");
            setError(message ? `${detail} ${message}` : detail);
            onCreated?.(created);
            onError?.(detail);
            return;
          }
        }
      }

      if (inventoryReceivesBattery && created?.id != null && batteryAttachTarget !== "inventory") {
        const inventoryItemId = Number(created.id);
        const issue =
          batteryAttachTarget === "station" && batteryCreateStationId != null
            ? { path: `/inventory/${inventoryItemId}/issue/battery/station`, body: { stationId: batteryCreateStationId } }
            : batteryAttachTarget === "bike" && batteryCreateBikeId != null
              ? { path: `/inventory/${inventoryItemId}/issue/battery/bike`, body: { bikeId: batteryCreateBikeId } }
              : null;
        if (issue && !Number.isNaN(inventoryItemId)) {
          const issueResponse = await authFetch(issue.path, {
            method: "POST",
            body: JSON.stringify(issue.body),
          });
          if (!issueResponse.ok) {
            // The pack is received (in warehouse stock); only the issue step failed.
            const message = await userMessageFromResponse("create", issueResponse);
            const detail = t("create.error.batteryReceivedIssueFailed");
            setError(message ? `${detail} ${message}` : detail);
            onCreated?.(created);
            onError?.(detail);
            return;
          }
        }
      }

      onCreated?.(created);
      onClose();
    } catch {
      setError(userMessageForNetwork("create"));
      onError?.(userMessageForNetwork("create"));
    } finally {
      setSaving(false);
    }
  };

  const formId = `create-resource-${section}`;

  const showDrawerPanel = (panelId: string) => !useDrawerTabs || drawerTab === panelId;

  const formFields = config.fields;
  const stationDetailFields =
    config.section === "stations"
      ? formFields.filter((field) => !STATION_LOCATION_FIELD_NAMES.has(field.name))
      : formFields;
  const stationLocationFields =
    config.section === "stations"
      ? formFields.filter((field) => STATION_LOCATION_FIELD_NAMES.has(field.name))
      : [];
  const userCreateAccountTypeField =
    config.section === "users" ? stationDetailFields.find((field) => field.name === "type") : undefined;
  const userCreateDetailFields =
    config.section === "users"
      ? stationDetailFields.filter((field) => field.name !== "type")
      : stationDetailFields;
  const inventoryKind = config.section === "inventory" ? inventoryReceiveKind(values) : "bike";
  const inventoryKindField =
    config.section === "inventory" ? formFields.find((field) => field.name === "kind") : undefined;
  const createDetailFields =
    config.section === "users"
      ? userCreateDetailFields
      : config.section === "inventory"
        ? formFields.filter(
            (field) => field.name !== "kind" && inventoryFieldVisible(field.name, inventoryKind),
          )
        : config.section === "owners" || config.section === "riders"
          ? []
          : stationDetailFields;

  return (
    <SlideOverDrawer
      open={open}
      title={config.title}
      description={config.description ?? undefined}
      onClose={onClose}
      tabs={useDrawerTabs ? drawerTabs : undefined}
      activeTab={drawerTab}
      onTabChange={setDrawerTab}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button type="submit" form={formId} className="btn primary" disabled={submitDisabled}>
            {saving ? t("common.saving") : config.submitLabel}
          </button>
        </>
      }
    >
      <form id={formId} className="form form-modal-panel" onSubmit={submit}>
        {error ? (
          <div className="login-error" role="alert">
            {error}
          </div>
        ) : null}

        {config.section === "users" && showDrawerPanel("details") && userCreateAccountTypeField ? (
          <>
            <ResourceFormField
              field={userCreateAccountTypeField}
              value={values.type ?? ""}
              disabled={saving}
              onValueChange={(next) => setValues({ ...values, type: next })}
              file={null}
              onFileChange={() => {}}
            />
          </>
        ) : null}

        {config.section === "agents" && showDrawerPanel("details") ? (
          <>
            <p className="sub">{t("create.agents.intro")}</p>
            <label className="field">
              <span>{t("modals.picker.findAccount")}</span>
              <input
                type="search"
                value={agentUserSearch}
                disabled={saving || loadingAgentUsers}
                onChange={(event) => setAgentUserSearch(event.target.value)}
                placeholder={t("modals.picker.searchAgentAccount")}
                autoComplete="off"
                aria-label={t("modals.picker.searchAgentAccount")}
              />
            </label>
            {loadingAgentUsers ? (
              <p className="sub">{t("modals.picker.loadingAccounts")}</p>
            ) : (
              <label className="field">
                <span>{t("modals.picker.userAccountFloat", { count: filteredAgentUsers.length })}</span>
                <select
                  value={agentUserId != null ? String(agentUserId) : ""}
                  disabled={saving || filteredAgentUsers.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setAgentUserId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredAgentUsers.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.picker.findAccount")}
                >
                  <option value="">
                    {filteredAgentUsers.length === 0
                      ? t("modals.picker.noEligibleAccounts")
                      : t("modals.picker.chooseAccount")}
                  </option>
                  {filteredAgentUsers.map((user) => (
                    <option key={user.id} value={String(user.id)}>
                      {agentUserOptionLine(user, t("create.profile.incompleteSuffix"))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedAgentUser ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setAgentUserId(null)}>
                {agentUserOptionLine(selectedAgentUser)}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {config.section === "riders" && showDrawerPanel("details") ? (
          <>
            <p className="sub">{t("create.riders.introRider")}</p>
            <p className="sub">{t("create.riders.ownerRidesHint")}</p>
          </>
        ) : null}

        {config.section === "owners" && showDrawerPanel("details") ? (
          <>
            <p className="sub">{t("create.owners.intro")}</p>
            <label className="field">
              <span>
                {t("modals.picker.findAccount")}
                <span className="col-required" aria-hidden="true">
                  {" "}
                  *
                </span>
              </span>
              <input
                type="search"
                value={ownerPortalUserSearch}
                disabled={saving || loadingOwnerPortalUsers}
                onChange={(event) => setOwnerPortalUserSearch(event.target.value)}
                placeholder={t("modals.picker.searchOwnerPortalAccount")}
                autoComplete="off"
                aria-label={t("modals.picker.searchOwnerPortalAccount")}
              />
            </label>
            {loadingOwnerPortalUsers ? (
              <p className="sub">{t("modals.picker.loadingAccounts")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.picker.userAccountOwnerPortal", { count: filteredOwnerPortalUsers.length })}
                </span>
                <select
                  value={ownerPortalUserId != null ? String(ownerPortalUserId) : ""}
                  disabled={saving || filteredOwnerPortalUsers.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setOwnerPortalUserId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredOwnerPortalUsers.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.picker.findAccount")}
                >
                  <option value="">
                    {filteredOwnerPortalUsers.length === 0
                      ? t("modals.picker.noEligibleAccounts")
                      : t("modals.picker.chooseAccount")}
                  </option>
                  {filteredOwnerPortalUsers.map((user) => (
                    <option key={user.id} value={String(user.id)}>
                      {agentUserOptionLine(user, t("create.profile.incompleteSuffix"))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedOwnerPortalUser ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setOwnerPortalUserId(null)}>
                {agentUserOptionLine(selectedOwnerPortalUser)}
              </PickerSelectionStatus>
            ) : null}
            <label className="field field-checkbox">
              <input
                type="checkbox"
                checked={ownerIsRider}
                disabled={saving}
                onChange={(event) => setOwnerIsRider(event.target.checked)}
                aria-describedby="create-owner-is-rider-help"
              />
              <span>{t("create.owners.alsoRides")}</span>
            </label>
            <p className="sub" id="create-owner-is-rider-help">
              {t("create.owners.alsoRidesHelp")}
            </p>
          </>
        ) : null}

        {config.section === "riders" && showDrawerPanel("details") ? (
          <>
            <label className="field">
              <span>
                {t("modals.picker.findRider")}
                <span className="col-required" aria-hidden="true">
                  {" "}
                  *
                </span>
              </span>
              <input
                type="search"
                value={directoryRiderUserSearch}
                disabled={saving || loadingDirectoryRiderUsers}
                onChange={(event) => setDirectoryRiderUserSearch(event.target.value)}
                placeholder={t("modals.picker.searchRiderFull")}
                autoComplete="off"
                aria-label={t("modals.picker.searchRiderFull")}
              />
            </label>
            {loadingDirectoryRiderUsers ? (
              <p className="sub">{t("modals.picker.loadingRiders")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.picker.userAccountRiderUnassigned", {
                    count: filteredDirectoryRiderUsers.length,
                  })}
                </span>
                <select
                  value={directoryRiderUserId != null ? String(directoryRiderUserId) : ""}
                  disabled={saving || filteredDirectoryRiderUsers.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setDirectoryRiderUserId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredDirectoryRiderUsers.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.picker.findRider")}
                >
                  <option value="">
                    {filteredDirectoryRiderUsers.length === 0
                      ? t("modals.picker.noEligibleAccounts")
                      : t("modals.picker.chooseAccount")}
                  </option>
                  {filteredDirectoryRiderUsers.map((user) => (
                    <option key={user.id} value={String(user.id)}>
                      {riderUserOptionLine(user, t("create.profile.incompleteSuffix"))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedDirectoryRiderUser ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setDirectoryRiderUserId(null)}>
                {riderUserOptionLine(selectedDirectoryRiderUser)}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {(config.section === "agents" || config.section === "owners" || config.section === "riders") &&
        showDrawerPanel("profile") ? (
          registrationUser ? (
            <>
              <p className="sub">{t("create.profile.intro")}</p>
              {profileFields.map((field) => (
                <ResourceFormField
                  key={field.name}
                  field={field}
                  value={profileValues[field.name] ?? ""}
                  disabled={saving}
                  onValueChange={(next) => updateProfileDraft({ values: { [field.name]: next } })}
                  file={field.type === "file" ? profilePhoto : null}
                  onFileChange={(next) => updateProfileDraft({ photo: next })}
                  existingFileUrl={field.type === "file" ? (registrationUser.image ?? null) : undefined}
                />
              ))}
            </>
          ) : (
            <p className="sub">{t("create.profile.pickAccountFirst")}</p>
          )
        ) : null}

        {config.section === "users" && showDrawerPanel("station") && userCreateIsSwapper ? (
          <>
            <label className="field">
              <span>
                {t("modals.picker.findStation")}
                <span className="sub"> {t("modals.picker.recentSearchHint", { limit: RECENT_PICKER_LIMIT })}</span>
              </span>
              <input
                type="search"
                value={userStationSearch}
                disabled={saving || loadingUserStations}
                onChange={(event) => setUserStationSearch(event.target.value)}
                placeholder={t("modals.picker.searchStation")}
                autoComplete="off"
                aria-label={t("modals.picker.searchStation")}
              />
            </label>
            {loadingUserStations ? (
              <p className="sub">{t("modals.picker.loadingStations")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.picker.station")} ({t("modals.picker.shownCount", { count: filteredUserStations.length })}
                  {!userStationSearch.trim()
                    ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT })
                    : ""}
                  )
                </span>
                <select
                  value={userStationId != null ? String(userStationId) : ""}
                  disabled={saving || filteredUserStations.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setUserStationId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredUserStations.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.picker.station")}
                >
                  <option value="">
                    {filteredUserStations.length === 0 ? t("common.noMatches") : t("common.unassigned")}
                  </option>
                  {filteredUserStations.map((station) => (
                    <option key={station.id} value={String(station.id)}>
                      {stationOptionLine(station)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedUserStation ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setUserStationId(null)}>
                {stationOptionLine(selectedUserStation)}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {directoryRiderFleetPicker ||
        (bikeOwnerPicker && (!useDrawerTabs || showDrawerPanel("assignment"))) ? (
          <>
            <label className="field">
              <span>
                {t("modals.picker.findOwner")}
                {directoryRiderFleetPicker || bikeOwnerPicker ? (
                  <>
                    <span className="col-required" aria-hidden="true">
                      {" "}
                      *
                    </span>
                    <span className="sr-only"> {t("common.requiredSr")}</span>
                  </>
                ) : (
                  <span className="sub">
                    {" "}
                    {t("modals.picker.optionalWarehouse")}
                    {t("modals.picker.optionalWarehouseClose")}
                  </span>
                )}
              </span>
              <input
                type="search"
                value={walletOwnerSearch}
                disabled={saving || loadingWalletUsers}
                onChange={(event) => setWalletOwnerSearch(event.target.value)}
                placeholder={t("modals.picker.searchOwnerContact")}
                autoComplete="off"
                aria-label={t("modals.picker.searchOwnerContact")}
              />
            </label>
            {loadingWalletUsers ? (
              <p className="sub">{t("modals.picker.loadingOwners")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.picker.fleetOwner")} ({t("modals.picker.shownCount", { count: filteredWalletOwners.length })}
                  {bikeOwnerPicker && !walletOwnerSearch.trim()
                    ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT })
                    : ""}
                  )
                  {directoryRiderFleetPicker || bikeOwnerPicker ? (
                    <>
                      <span className="col-required" aria-hidden="true">
                        {" "}
                        *
                      </span>
                      <span className="sr-only"> {t("common.requiredSr")}</span>
                    </>
                  ) : null}
                </span>
                <select
                  value={walletOwnerId != null ? String(walletOwnerId) : ""}
                  disabled={saving || filteredWalletOwners.length === 0}
                  required={directoryRiderFleetPicker || bikeOwnerPicker}
                  onChange={(event) => {
                    const v = event.target.value;
                    setWalletOwnerId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredWalletOwners.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.picker.fleetOwner")}
                >
                  <option value="">
                    {filteredWalletOwners.length === 0 ? t("common.noMatches") : t("modals.picker.chooseOwner")}
                  </option>
                  {filteredWalletOwners.map((o) => (
                    <option key={o.id} value={String(o.id)}>
                      {ownerOptionLine(o)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedWalletOwner ? (
              <PickerSelectionStatus disabled={saving || loadingWalletUsers} onClear={() => setWalletOwnerId(null)}>
                {ownerOptionLine(selectedWalletOwner)}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {config.section === "incidents" && showDrawerPanel("swap") ? (
          <>
            <p className="sub">{t("create.incidents.swapOptional")}</p>
            <label className="field">
              <span>{t("modals.picker.findSwap")}</span>
              <input
                type="search"
                value={incidentSwapSearch}
                disabled={saving || loadingIncidentSwaps}
                onChange={(event) => setIncidentSwapSearch(event.target.value)}
                placeholder={t("modals.picker.searchSwapRider")}
                autoComplete="off"
                aria-label={t("modals.picker.searchSwapRider")}
              />
            </label>
            {loadingIncidentSwaps ? (
              <p className="sub">{t("modals.picker.loadingSwaps")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.picker.swap")} ({t("modals.picker.shownCount", { count: filteredIncidentSwaps.length })}
                  {!incidentSwapSearch.trim()
                    ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT })
                    : ""}
                  )
                </span>
                <select
                  value={incidentSwapId != null ? String(incidentSwapId) : ""}
                  disabled={saving || filteredIncidentSwaps.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setIncidentSwapId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredIncidentSwaps.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.picker.swap")}
                >
                  <option value="">
                    {filteredIncidentSwaps.length === 0 ? t("common.noMatches") : t("modals.picker.noSwapLinked")}
                  </option>
                  {filteredIncidentSwaps.map((swap) => (
                    <option key={swap.id} value={String(swap.id)}>
                      {swapOptionLine(swap, t("create.picker.unknownRider"))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedIncidentSwap ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setIncidentSwapId(null)}>
                {swapOptionLine(selectedIncidentSwap, t("create.picker.unknownRider"))}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {config.section === "stations" && (!useDrawerTabs || showDrawerPanel("location")) ? (
          <>
            <PlacesLocationPicker disabled={saving} onPlaceSelected={onStationPlaceSelected} />
            {stationLocationFields.map((field) => (
              <ResourceFormField
                key={field.name}
                field={field}
                value={values[field.name] ?? ""}
                disabled={saving}
                onValueChange={(next) => setValues({ ...values, [field.name]: next })}
                file={files[field.name] ?? null}
                onFileChange={(next) => setFiles({ ...files, [field.name]: next })}
              />
            ))}
          </>
        ) : null}

        {inventoryReceivesBike && showDrawerPanel("details") ? (
          <div className="create-attach-target">
            <p className="sub">{t("create.inventory.attachIntro")}</p>
            <div className="drawer-tabs" role="radiogroup" aria-label={t("create.inventory.attachIntro")}>
              {(
                [
                  { id: "warehouse", owner: false, label: t("create.inventory.attach.warehouse") },
                  { id: "owner", owner: true, label: t("create.inventory.attach.fleetOwner") },
                ] as const
              ).map((option) => {
                const selected = bikeIssueToOwner === option.owner;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={saving}
                    className={selected ? "drawer-tab drawer-tab-active" : "drawer-tab"}
                    onClick={() => {
                      setBikeIssueToOwner(option.owner);
                      if (!option.owner) {
                        setWalletOwnerId(null);
                      } else {
                        setDrawerTab("assignment");
                      }
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {inventoryReceivesBattery && showDrawerPanel("details") ? (
          <div className="create-attach-target">
            <p className="sub">{t("create.inventory.attachIntro")}</p>
            <div className="drawer-tabs" role="radiogroup" aria-label={t("create.inventory.attachIntro")}>
              {(
                [
                  { id: "inventory", label: t("create.inventory.attach.warehouse") },
                  { id: "station", label: t("create.batteries.attach.station") },
                  { id: "bike", label: t("create.batteries.attach.bike") },
                ] as const
              ).map((option) => {
                const selected = batteryAttachTarget === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={saving}
                    className={selected ? "drawer-tab drawer-tab-active" : "drawer-tab"}
                    onClick={() => setBatteryAttachTarget(option.id)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {inventoryReceivesBattery && showDrawerPanel("attach") && batteryAttachTarget === "station" ? (
          <>
            <p className="sub">{t("create.batteries.attach.stationHint")}</p>
            <label className="field">
              <span>{t("modals.attachBatteryStation.findStation")}</span>
              <input
                type="search"
                value={batteryCreateStationSearch}
                disabled={saving || loadingBatteryCreateStations}
                onChange={(event) => setBatteryCreateStationSearch(event.target.value)}
                placeholder={t("modals.attachBatteryStation.findStation")}
                autoComplete="off"
                aria-label={t("modals.attachBatteryStation.findStation")}
              />
            </label>
            {loadingBatteryCreateStations ? (
              <p className="sub">{t("modals.picker.loadingStations")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.attachBatteryStation.stationField")} (
                  {t("modals.picker.shownCount", { count: filteredBatteryCreateStations.length })}
                  {!batteryCreateStationSearch.trim()
                    ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT })
                    : ""}
                  )
                  <span className="col-required" aria-hidden="true">
                    {" "}
                    *
                  </span>
                  <span className="sr-only"> {t("common.requiredSr")}</span>
                </span>
                <select
                  value={batteryCreateStationId != null ? String(batteryCreateStationId) : ""}
                  disabled={saving || filteredBatteryCreateStations.length === 0}
                  required
                  onChange={(event) => {
                    const v = event.target.value;
                    setBatteryCreateStationId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredBatteryCreateStations.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.attachBatteryStation.stationField")}
                >
                  <option value="">
                    {filteredBatteryCreateStations.length === 0
                      ? t("common.noMatches")
                      : t("modals.attachBatteryStation.errorSelect")}
                  </option>
                  {filteredBatteryCreateStations.map((station) => (
                    <option key={station.id} value={String(station.id)}>
                      {station.id} · {stationOptionLine(station)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedBatteryCreateStation ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setBatteryCreateStationId(null)}>
                {selectedBatteryCreateStation.id} · {stationOptionLine(selectedBatteryCreateStation)}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {inventoryReceivesBattery && showDrawerPanel("attach") && batteryAttachTarget === "bike" ? (
          <>
            <p className="sub">{t("create.batteries.attach.bikeHint")}</p>
            <label className="field">
              <span>{t("modals.attachBatteryBike.findBike")}</span>
              <input
                type="search"
                value={batteryCreateBikeSearch}
                disabled={saving || loadingBatteryCreateBikes}
                onChange={(event) => setBatteryCreateBikeSearch(event.target.value)}
                placeholder={t("modals.attachBatteryBike.findBike")}
                autoComplete="off"
                aria-label={t("modals.attachBatteryBike.findBike")}
              />
            </label>
            {loadingBatteryCreateBikes ? (
              <p className="sub">{t("modals.picker.loadingBikes")}</p>
            ) : (
              <label className="field">
                <span>
                  {t("modals.attachBatteryBike.bikeField")} (
                  {t("modals.picker.shownCount", { count: filteredBatteryCreateBikes.length })}
                  {!batteryCreateBikeSearch.trim()
                    ? t("modals.picker.shownRecentSuffix", { limit: RECENT_PICKER_LIMIT })
                    : ""}
                  )
                  <span className="col-required" aria-hidden="true">
                    {" "}
                    *
                  </span>
                  <span className="sr-only"> {t("common.requiredSr")}</span>
                </span>
                <select
                  value={batteryCreateBikeId != null ? String(batteryCreateBikeId) : ""}
                  disabled={saving || filteredBatteryCreateBikes.length === 0}
                  required
                  onChange={(event) => {
                    const v = event.target.value;
                    setBatteryCreateBikeId(v === "" ? null : Number(v));
                  }}
                  size={Math.min(8, Math.max(4, filteredBatteryCreateBikes.length || 4))}
                  className="station-picker create-wallet-user-select"
                  aria-label={t("modals.attachBatteryBike.bikeField")}
                >
                  <option value="">
                    {filteredBatteryCreateBikes.length === 0
                      ? t("modals.attachBikeBattery.noEligible")
                      : t("modals.attachBatteryBike.errorSelect")}
                  </option>
                  {filteredBatteryCreateBikes.map((bike) => (
                    <option key={bike.id} value={String(bike.id)}>
                      {bikeCreateOptionLine(bike)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedBatteryCreateBike ? (
              <PickerSelectionStatus disabled={saving} onClear={() => setBatteryCreateBikeId(null)}>
                {bikeCreateOptionLine(selectedBatteryCreateBike)}
              </PickerSelectionStatus>
            ) : null}
          </>
        ) : null}

        {config.section === "stations" && showDrawerPanel("swapper") ? (
          <>
            <p className="sub">{t("create.stations.swapperOptional")}</p>
            <SwapperMultiPicker
              swappers={stationSwappers}
              selectedIds={stationSwapperIds}
              onSelectedIdsChange={(next) => {
                setStationSwapperIds(next);
                setStationSwapperMoveConfirmed(false);
              }}
              disabled={saving}
              loading={loadingStationSwappers}
              currentStationId={null}
              moveConfirmed={stationSwapperMoveConfirmed}
              onMoveConfirmedChange={setStationSwapperMoveConfirmed}
            />
          </>
        ) : null}

        {config.section === "inventory" && showDrawerPanel("details") && inventoryKindField ? (
          <>
            <ResourceFormField
              field={inventoryKindField}
              value={values.kind ?? inventoryKindField.defaultValue ?? "bike"}
              disabled={saving}
              onValueChange={(next) => {
                const nextKind: InventoryReceiveKind = next.trim() === "battery" ? "battery" : "bike";
                const cleared = { ...values, kind: next };
                const hideFields =
                  nextKind === "bike" ? INVENTORY_BATTERY_ONLY_FIELDS : INVENTORY_BIKE_ONLY_FIELDS;
                for (const name of hideFields) {
                  cleared[name as keyof typeof cleared] = "";
                }
                setValues(cleared);
              }}
              file={null}
              onFileChange={() => {}}
            />
            <label className="field">
              <span>
                {t("fields.keys.warehouseId")}
                <span className="col-required" aria-hidden="true">
                  {" "}
                  *
                </span>
                <span className="sr-only"> {t("common.requiredSr")}</span>
              </span>
              {loadingInventoryWarehouses ? (
                <p className="sub">{t("create.inventory.loadingWarehouses")}</p>
              ) : (
                <select
                  value={inventoryWarehouseId != null ? String(inventoryWarehouseId) : ""}
                  disabled={saving || inventoryWarehouses.length === 0 || lockedWarehouseId !== null}
                  required
                  onChange={(event) => {
                    const v = event.target.value;
                    setInventoryWarehouseId(v === "" ? null : Number(v));
                  }}
                  aria-label={t("fields.keys.warehouseId")}
                >
                  <option value="">
                    {inventoryWarehouses.length === 0
                      ? t("common.noMatches")
                      : t("create.inventory.chooseWarehouse")}
                  </option>
                  {inventoryWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={String(warehouse.id)}>
                      {warehouseOptionLine(warehouse)}
                    </option>
                  ))}
                </select>
              )}
            </label>
          </>
        ) : null}

        {(!useDrawerTabs || showDrawerPanel("details")) &&
        config.section !== "riders"
          ? createDetailFields.map((field) => (
              <ResourceFormField
                key={field.name}
                field={field}
                value={values[field.name] ?? ""}
                disabled={saving || (config.section === "users" && !userCreateAccountTypeChosen)}
                onValueChange={(next) => setValues({ ...values, [field.name]: next })}
                file={files[field.name] ?? null}
                onFileChange={(next) => setFiles({ ...files, [field.name]: next })}
              />
            ))
          : null}

        {config.section === "owners" && (!useDrawerTabs || showDrawerPanel("fleet")) ? (
          <div className="owner-fleet-block">
            <label className="field field-checkbox">
              <input
                type="checkbox"
                checked={registerOwnerFleet}
                disabled={saving}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setRegisterOwnerFleet(checked);
                  if (checked && ownerBikes.length === 0) {
                    setOwnerBikes([emptyOwnerBike()]);
                  }
                }}
              />
              <span>{t("create.owners.registerFleet")}</span>
            </label>
            {registerOwnerFleet ? <p className="sub">{t("create.owners.fleetAutoLink")}</p> : null}
            {registerOwnerFleet
              ? ownerBikes.map((draft, index) => (
                  <fieldset key={index} className="owner-fleet-bike" disabled={saving}>
                    <legend className="sub">{t("create.owners.bikeLegend", { index: index + 1 })}</legend>
                    <label className="field">
                      <span>
                        {t("fields.keys.plateNumber")}
                        <span className="col-required" aria-hidden="true">
                          {" "}
                          *
                        </span>
                      </span>
                      <input
                        type="text"
                        value={draft.plateNumber}
                        onChange={(event) => {
                          const plateNumber = event.target.value;
                          setOwnerBikes((rows) =>
                            rows.map((row, i) => (i === index ? { ...row, plateNumber } : row)),
                          );
                        }}
                        autoComplete="off"
                      />
                    </label>
                    <label className="field">
                      <span>
                        {t("fields.keys.serialNumber")}
                        <span className="col-required" aria-hidden="true">
                          {" "}
                          *
                        </span>
                      </span>
                      <input
                        type="text"
                        value={draft.serialNumber}
                        onChange={(event) => {
                          const serialNumber = event.target.value;
                          setOwnerBikes((rows) =>
                            rows.map((row, i) => (i === index ? { ...row, serialNumber } : row)),
                          );
                        }}
                        autoComplete="off"
                      />
                    </label>
                    <label className="field">
                      <span>
                        {t("fields.keys.model")}
                        <span className="col-required" aria-hidden="true">
                          {" "}
                          *
                        </span>
                      </span>
                      <input
                        type="text"
                        value={draft.model}
                        onChange={(event) => {
                          const model = event.target.value;
                          setOwnerBikes((rows) => rows.map((row, i) => (i === index ? { ...row, model } : row)));
                        }}
                        autoComplete="off"
                      />
                    </label>
                    <label className="field">
                      <span>{t("fields.keys.chassisNumber")}</span>
                      <input
                        type="text"
                        value={draft.chassisNumber}
                        onChange={(event) => {
                          const chassisNumber = event.target.value;
                          setOwnerBikes((rows) =>
                            rows.map((row, i) => (i === index ? { ...row, chassisNumber } : row)),
                          );
                        }}
                        autoComplete="off"
                      />
                    </label>
                    {ownerBikes.length > 1 ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setOwnerBikes((rows) => rows.filter((_, i) => i !== index))}
                      >
                        {t("common.removeBike")}
                      </button>
                    ) : null}
                  </fieldset>
                ))
              : null}
            {registerOwnerFleet ? (
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => setOwnerBikes((rows) => [...rows, emptyOwnerBike()])}
              >
                {t("common.addAnotherBike")}
              </button>
            ) : null}
          </div>
        ) : null}
      </form>
    </SlideOverDrawer>
  );
}
