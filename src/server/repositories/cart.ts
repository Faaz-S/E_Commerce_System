import type { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { StoreError } from "../errors";
import { MAX_QUANTITY } from "@/lib/store";

export async function lockCart(tx: Prisma.TransactionClient, ownerKey: string) {
  // Every cart writer takes the same transaction-scoped PostgreSQL lock.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${ownerKey}, 0))`;
}

export function readLines(ownerKey: string, conn: Prisma.TransactionClient = db) {
  return conn.cartLine.findMany({ where: { ownerKey }, include: { product: true }, orderBy: { productId: "asc" } });
}

export async function writeLine(ownerKey: string, productId: string, quantity: number, mode: "add" | "set" | "remove") {
  return db.$transaction(async (tx) => {
    await lockCart(tx, ownerKey);
    const key = { ownerKey, productId };
    if (mode === "remove") {
      await tx.cartLine.deleteMany({ where: key });
    } else {
      const current = await tx.cartLine.findUnique({ where: { ownerKey_productId: key } });
      if (mode === "set" && !current) throw new StoreError(404, "This item is no longer in your cart.");
      const product = await tx.product.findUnique({ where: { id: productId, active: true } });
      if (!product) throw new StoreError(404, "This product is no longer available.");
      const next = mode === "add" ? (current?.quantity ?? 0) + quantity : quantity;
      if (next > MAX_QUANTITY && next >= (current?.quantity ?? 0)) throw new StoreError(409, "The cart limit is 99 units per product.");
      if (next > product.stock && next >= (current?.quantity ?? 0)) {
        throw new StoreError(409, `Only ${product.stock} units of ${product.name} remain in stock.`);
      }
      await tx.cartLine.upsert({ where: { ownerKey_productId: key }, create: { ...key, quantity: next }, update: { quantity: next } });
    }
    return readLines(ownerKey, tx);
  });
}

export function clearCart(tx: Prisma.TransactionClient, ownerKey: string) {
  return tx.cartLine.deleteMany({ where: { ownerKey } });
}

export async function mergeCarts(guestKey: string, ownerKey: string) {
  await db.$transaction(async (tx) => {
    for (const key of [guestKey, ownerKey].sort()) await lockCart(tx, key);
    const guests = await readLines(guestKey, tx);
    for (const { productId, quantity, product } of guests) {
      if (!product.active) continue;
      const key = { ownerKey, productId };
      const saved = await tx.cartLine.findUnique({ where: { ownerKey_productId: key } });
      const merged = Math.min(MAX_QUANTITY, quantity + (saved?.quantity ?? 0));
      // Preserve the selected quantity and let the cart flag any stock changes.
      await tx.cartLine.upsert({ where: { ownerKey_productId: key }, create: { ...key, quantity: merged }, update: { quantity: merged } });
    }
    await clearCart(tx, guestKey);
  });
}

