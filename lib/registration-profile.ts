import type { TranslateFn } from "./i18n/translate";
import type { FieldSpec } from "./resource-create-config";
import { uploadImage } from "./upload-image";

/**
 * Profile fields collected when an existing user is registered as an agent, owner or rider.
 * Values already on the user are pre-filled; required ones block registration until filled.
 */
export type RegistrationProfileUser = {
  id: number;
  phone?: string | null;
  nationalId?: string | null;
  address?: string | null;
  image?: string | null;
};

type ProfileFieldName = "phone" | "nationalId" | "address" | "image";

const PROFILE_TEXT_FIELDS = ["phone", "nationalId", "address"] as const;

export const REQUIRED_PROFILE_FIELDS: readonly ProfileFieldName[] = ["phone", "nationalId"];

export function registrationProfileFields(t: TranslateFn): FieldSpec[] {
  return [
    { name: "phone", label: t("create.profile.phone"), type: "text", required: true },
    { name: "nationalId", label: t("create.profile.nationalId"), type: "text", required: true },
    { name: "address", label: t("create.profile.address"), type: "text" },
    {
      name: "image",
      label: t("create.profile.photo"),
      type: "file",
      accept: "image/*",
      uploadKind: "profile",
    },
  ];
}

function trimmed(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export function profileValuesFromUser(user: RegistrationProfileUser | undefined): Record<string, string> {
  return {
    phone: trimmed(user?.phone),
    nationalId: trimmed(user?.nationalId),
    address: trimmed(user?.address),
  };
}

/** Required profile fields that are still empty in the form. */
export function missingRequiredProfile(values: Record<string, string>): ProfileFieldName[] {
  return REQUIRED_PROFILE_FIELDS.filter((name) => trimmed(values[name]) === "");
}

/** True when the user row itself lacks a required field (used for picker hints). */
export function userProfileIncomplete(user: RegistrationProfileUser): boolean {
  return REQUIRED_PROFILE_FIELDS.some((name) => trimmed(user[name] as string | null | undefined) === "");
}

/**
 * PATCH body with only the fields that changed. Uploads a newly picked photo first.
 * Cleared optional fields are left alone (the API has no "unset" for these).
 */
export async function buildProfilePatch(
  user: RegistrationProfileUser,
  values: Record<string, string>,
  photo: File | null,
): Promise<Record<string, string>> {
  const patch: Record<string, string> = {};
  for (const name of PROFILE_TEXT_FIELDS) {
    const next = trimmed(values[name]);
    if (next !== "" && next !== trimmed(user[name])) {
      patch[name] = next;
    }
  }
  if (photo) {
    patch.image = await uploadImage(photo, "profile");
  }
  return patch;
}
