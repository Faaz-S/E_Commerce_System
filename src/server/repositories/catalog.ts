import type { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import type { catalogSchema, productSchema, reviewSchema } from "@/lib/validation";
import { db } from "../db";
import { StoreError } from "../errors";

export type CatalogQuery = z.infer<typeof catalogSchema>;

async function ratingsFor(ids: string[]) {
  const ratings = await db.review.groupBy({
    by: ["productId"], where: { productId: { in: ids } }, _avg: { stars: true }, _count: { stars: true },
  });
  return new Map(ratings.map((rating) => [rating.productId, { average: rating._avg.stars ?? 0, count: rating._count.stars }]));
}

export async function listProducts({ q, category, brand, sort }: CatalogQuery) {
  const orderBy: Record<CatalogQuery["sort"], Prisma.ProductOrderByWithRelationInput[]> = {
    featured: [{ featured: "desc" }, { createdAt: "desc" }, { name: "asc" }],
    "price-asc": [{ price: "asc" }, { name: "asc" }],
    "price-desc": [{ price: "desc" }, { name: "asc" }],
    name: [{ name: "asc" }],
  };
  // Each entered term may match a different attribute, e.g. "wireless audio".
  const terms = q?.split(/\s+/).filter(Boolean) ?? [];
  const search = terms.map((term) => {
    const contains = { contains: term.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
    return { OR: [{ name: contains }, { brand: contains }, { category: contains }, { description: contains }] };
  });
  const [products, brands] = await Promise.all([
    db.product.findMany({ where: { active: true, category, brand, AND: search }, orderBy: orderBy[sort] }),
    db.product.findMany({ where: { active: true }, select: { brand: true }, distinct: ["brand"], orderBy: { brand: "asc" } }),
  ]);
  if (sort === "name") {
    const names = new Intl.Collator("en-CA", { sensitivity: "base", numeric: true });
    products.sort((left, right) => names.compare(left.name, right.name));
  }
  const ratings = await ratingsFor(products.map(({ id }) => id));
  return { products: products.map((p) => ({ ...p, rating: ratings.get(p.id) })), brands: brands.map(({ brand }) => brand) };
}

export async function productDetail(slug: string) {
  const product = await db.product.findUnique({ where: { slug, active: true } });
  if (!product) return null;
  const [reviews, related] = await Promise.all([
    db.review.findMany({ where: { productId: product.id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    db.product.findMany({
      where: { active: true, category: product.category, id: { not: product.id } },
      orderBy: [{ featured: "desc" }, { name: "asc" }],
      take: 4,
    }),
  ]);
  return {
    product: { ...product, rating: { count: reviews.length, average: reviews.length ? reviews.reduce((sum, review) => sum + review.stars, 0) / reviews.length : 0 } },
    reviews: reviews.map(({ userId, user, stars, comment, createdAt }) => ({ userId, name: user.name, stars, comment, createdAt })),
    related,
  };
}

export async function featuredProducts() {
  const ranked = await db.orderItem.groupBy({
    by: ["productId"], where: { product: { active: true, stock: { gt: 0 } } },
    _sum: { quantity: true }, orderBy: [{ _sum: { quantity: "desc" } }, { productId: "asc" }], take: 2,
  });
  const ids = ranked.map(({ productId }) => productId);
  const [sold, curated] = await Promise.all([
    db.product.findMany({ where: { id: { in: ids }, active: true } }),
    db.product.findMany({ where: { id: { notIn: ids }, active: true, stock: { gt: 0 } }, orderBy: [{ featured: "desc" }, { name: "asc" }], take: 4 }),
  ]);
  const products = [...ids.flatMap((id) => sold.filter((entry) => entry.id === id)), ...curated].slice(0, 4);
  const ratings = await ratingsFor(products.map(({ id }) => id));
  return products.map((product) => ({ ...product, rating: ratings.get(product.id) }));
}

export async function inventory() {
  const [products, movements] = await Promise.all([
    db.product.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.stockMovement.findMany({
      take: 50, orderBy: { createdAt: "desc" },
      include: { product: { select: { name: true } } },
    }),
  ]);
  return { products, movements };
}

const uploadedImagePath = (slug: string) => "/api/product-images/" + slug;

export const getProductImage = (slug: string) => db.productImage.findFirst({
  where: { product: { slug } }, select: { data: true },
});

export function createProduct(data: Omit<z.infer<typeof productSchema>, "image">, slug: string, image: string | Uint8Array<ArrayBuffer>) {
  return db.product.create({ data: {
    ...data, slug, image: typeof image === "string" ? image : uploadedImagePath(slug),
    photo: typeof image === "string" ? undefined : { create: { data: image } },
    movements: { create: { delta: data.stock, reason: "Product added" } },
  } });
}

export function updateProduct(id: string, data: Partial<z.infer<typeof productSchema>> & { active?: boolean }, expectedStock?: number, photo?: Uint8Array<ArrayBuffer>) {
  return db.$transaction(async (tx) => {
    // Synchronize stock history with checkout's conditional product update.
    const [before] = await tx.$queryRaw<{ stock: number; slug: string; image: string }[]>`
      SELECT "stock", "slug", "image" FROM "Product" WHERE "id" = ${id} AND "active" FOR UPDATE
    `;
    if (!before) throw new StoreError(404, "This product is no longer available.");
    if (expectedStock !== undefined && before.stock !== expectedStock) {
      throw new StoreError(409, "Stock changed while you were editing. Refresh inventory and try again.");
    }
    const updated = await tx.product.update({
      where: { id },
      data: photo ? {
        ...data,
        image: uploadedImagePath(before.slug),
        photo: { upsert: { create: { data: photo }, update: { data: photo } } },
      } : data,
    });
    if (!photo && data.image && before.image === uploadedImagePath(before.slug)) {
      await tx.productImage.deleteMany({ where: { productId: id } });
    }
    if (!updated.active || updated.stock !== before.stock) {
      await tx.stockMovement.create({ data: {
        productId: id, delta: updated.stock - before.stock,
        reason: updated.active ? "Admin adjustment" : "Product removed",
      } });
    }
    return updated;
  });
}

export async function saveReview(userId: string, slug: string, data: z.infer<typeof reviewSchema>) {
  const product = await db.product.findUnique({ where: { slug, active: true }, select: { id: true } });
  if (!product) throw new StoreError(404, "This product is no longer available.");
  const productId = product.id;
  return db.review.upsert({
    where: { userId_productId: { userId, productId } },
    update: data,
    create: { userId, productId, ...data },
  });
}

export const isAvailable = (id: string) => db.product.findUnique({
  where: { id, active: true }, select: { id: true },
});

