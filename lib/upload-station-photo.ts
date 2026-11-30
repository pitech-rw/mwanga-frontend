import { uploadImage } from "./upload-image";

export async function uploadStationPhoto(file: File): Promise<string> {
  return uploadImage(file, "station");
}