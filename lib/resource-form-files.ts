import type { FieldSpec, ResourceSection } from "./resource-create-config";
import { uploadImage, type ImageUploadKind } from "./upload-image";

export function emptyFileState(fields: FieldSpec[]): Record<string, File | null> {
  const entries = fields.filter((field) => field.type === "file").map((field) => [field.name, null] as const);
  return Object.fromEntries(entries);
}

function resolveUploadKind(section: ResourceSection, field: FieldSpec): ImageUploadKind | null {
  if (field.type !== "file") {
    return null;
  }
  if (field.uploadKind) {
    return field.uploadKind;
  }
  if (field.name === "photo") {
    return "station";
  }
  if (field.name !== "image") {
    return null;
  }
  switch (section) {
    case "incidents":
      return "incident";
    case "users":
      return "profile";
    case "bikes":
      return "bike";
    case "violations":
      return "violation";
    default:
      return null;
  }
}

export async function mergeUploadedFiles(
  section: ResourceSection,
  fields: FieldSpec[],
  files: Record<string, File | null>,
  target: Record<string, unknown>,
): Promise<void> {
  for (const field of fields) {
    if (field.type !== "file") {
      continue;
    }
    const file = files[field.name];
    if (!file) {
      continue;
    }
    const kind = resolveUploadKind(section, field);
    if (!kind) {
      continue;
    }
    target[field.name] = await uploadImage(file, kind);
  }
}