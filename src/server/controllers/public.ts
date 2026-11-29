import { endpoint, input, json, query } from "../http";
import { StoreError } from "../errors";
import { catalogSchema, reviewSchema } from "@/lib/validation";
import * as catalog from "../repositories/catalog";
import { requireUser } from "../services/identity";

export const products = endpoint(async (request) => json(await catalog.listProducts(catalogSchema.parse(query(request)))));

export const product = endpoint(async (_request, { params }) => {
  const detail = await catalog.productDetail((await params).slug);
  if (!detail) throw new StoreError(404, "This product is no longer available.");
  return json(detail);
});

export const featured = endpoint(async () => json({ products: await catalog.featuredProducts() }));

export const review = endpoint(async (request, { params }) => {
  const user = await requireUser(request, "CUSTOMER");
  return json(await catalog.saveReview(user.id, (await params).slug, await input(request, reviewSchema)));
});

