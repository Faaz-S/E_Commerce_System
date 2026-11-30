import type { NextRequest } from "next/server";
import { endpoint } from "../http";
import { StoreError } from "../errors";
import { getProductImage } from "../repositories/catalog";
import { maxUploadBytes, prepareProductImage } from "../services/product-images";

export async function readProductUpload(request: NextRequest) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) return null;
  if (Number(request.headers.get("content-length")) > maxUploadBytes + 16_384) throw new StoreError(413, "Choose an image no larger than 1 MB.");

  let form: FormData;
  try { form = await request.formData(); }
  catch { throw new StoreError(400, "The image upload could not be read."); }

  const product = form.get("product");
  const file = form.get("photo");
  if (typeof product !== "string" || product.length > 8000 || !(file instanceof File)) {
    throw new StoreError(400, "Include product details and an image file.");
  }
  let payload: unknown;
  try { payload = JSON.parse(product); }
  catch { throw new StoreError(400, "Invalid product details."); }
  return { payload, photo: await prepareProductImage(file) };
}

export const productImage = endpoint(async (_request, { params }) => {
  const { slug } = await params;
  if (slug.length > 120) throw new StoreError(404, "Image not found.");
  const image = await getProductImage(slug);
  if (!image) throw new StoreError(404, "Image not found.");
  return new Response(new Uint8Array(image.data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" },
  });
});

