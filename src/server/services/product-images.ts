import sharp from "sharp";
import { StoreError } from "../errors";

export const maxUploadBytes = 1024 * 1024;

export async function prepareProductImage(file: File) {
  if (!file.size || file.size > maxUploadBytes) throw new StoreError(400, "Choose an image no larger than 1 MB.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new StoreError(400, "Choose a JPEG, PNG, or WebP image.");
  }
  try {
    const raw = new Uint8Array(await file.arrayBuffer());
    const image = sharp(raw, { limitInputPixels: 12_000_000 });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new Error("Unsupported image");
    const result = await image.rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    return new Uint8Array(result);
  } catch {
    throw new StoreError(400, "Choose a readable JPEG, PNG, or WebP image up to 12 megapixels.");
  }
}

