import { uploadImage } from "./upload-image";

export async function uploadIncidentPhoto(file: File): Promise<string> {
  return uploadImage(file, "incident");
}