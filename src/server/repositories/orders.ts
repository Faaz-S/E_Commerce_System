import { Prisma } from "@/generated/prisma/client";
import type { Address } from "@/lib/contracts";
import { db } from "../db";
import { clearCart, lockCart, readLines } from "./cart";
import { StoreError } from "../errors";

type Purchase = {
  userId: string; requestId: string; buyerName: string; buyerEmail: string;
  shipping: Address; billing: Address; payment: { brand: string; last4: string };
};

export function placeOrder(ownerKey: string, purchase: Purchase, expectedTotal: number, authorize: () => void) {
  return db.$transaction(async (tx) => {
    await lockCart(tx, ownerKey);
    const existing = await tx.order.findUnique({ where: { userId_requestId: { userId: purchase.userId, requestId: purchase.requestId } } });
    if (existing) return existing;

    const lines = await readLines(ownerKey, tx);
    if (!lines.length) throw new StoreError(409, "Your cart is empty.");
    for (const { product, quantity } of lines) {
      if (!product.active || quantity > product.stock) throw new StoreError(409, `There is insufficient stock for ${product.name}. Update your cart and try again.`);
    }
    const total = lines.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
    if (total !== expectedTotal) throw new StoreError(409, "Your bag total changed. Review the updated total and try again.");
    if (total > 2_147_483_647) throw new StoreError(409, "This cart exceeds the order limit. Remove items and try again.");

    authorize();
    // Product IDs are ordered to keep lock acquisition consistent across carts.
    // A price change after the cart read requires the buyer to retry at the new price.
    const items = [];
    for (const { product, quantity } of lines) {
      const changed = await tx.product.updateMany({
        where: { id: product.id, active: true, price: product.price, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (changed.count !== 1) throw new StoreError(409, `Stock or price changed for ${product.name}. Review your cart and try again.`);
      items.push({ productId: product.id, name: product.name, price: product.price, quantity });
    }
    const order = await tx.order.create({ data: { ...purchase, total, items: { create: items } } });
    await tx.stockMovement.createMany({
      data: items.map(({ productId, quantity }) => ({ productId, delta: -quantity, reason: "Order placed" })),
    });
    await clearCart(tx, ownerKey);
    return order;
  });
}

const include = { items: { orderBy: { name: "asc" as const } } };
export const getOrder = (id: string, userId?: string) => db.order.findUnique({ where: { id, userId }, include });
export const customerOrders = (userId: string) => db.order.findMany({ where: { userId }, include, orderBy: { createdAt: "desc" } });

export function filterOrders(filters: { customer?: string; product?: string; from?: Date; until?: Date }) {
  const contains = (value: string) => ({ contains: value.replace(/[\\%_]/g, "\\$&"), mode: Prisma.QueryMode.insensitive });
  const customer = filters.customer ? contains(filters.customer) : undefined;
  return db.order.findMany({
    where: {
      OR: customer ? [{ buyerName: customer }, { buyerEmail: customer }] : undefined,
      items: filters.product ? { some: { name: contains(filters.product) } } : undefined,
      createdAt: { gte: filters.from, lt: filters.until },
    },
    include,
    orderBy: { createdAt: "desc" },
  });
}

