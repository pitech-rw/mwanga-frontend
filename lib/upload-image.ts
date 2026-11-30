import { userMessageForNetwork, userMessageFromResponse } from "./api-errors";
import { authFetch } from "./auth";
import { getApiUrl } from "./api";

export type ImageUploadKind = "station" | "incident" | "profile" | "bike" | "violation";

function uploadPath(kind: ImageUploadKind): string {
  return `/uploads/${kind}-photo`;
}

export function normalizeUploadedImagePath(path: unknown): string {
  if (typeof path !== "string" || path.trim() === "") {
    throw new Error("Upload did not return a valid photo path.");
  }
  const trimmed = path.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (!trimmed.startsWith("/")) {
    throw new Error("Upload did not return a valid photo path.");
  }
  return `${getApiUrl()}${trimmed}`;
}

export async function uploadImage(file: File, kind: ImageUploadKind): Promise<string> {
  const form = new FormData();
  form.append("file", file);

  const response = await authFetch(uploadPath(kind), {
    method: "POST",
    body: form,
  });

  if (!response.ok) {
    throw new Error(await userMessageFromResponse("create", response));
  }

  let path: unknown;
  try {
    const data = (await response.json()) as { path?: string };
    path = data.path;
  } catch {
    throw new Error(userMessageForNetwork("create"));
  }

  return normalizeUploadedImagePath(path);
}