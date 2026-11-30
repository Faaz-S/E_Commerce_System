import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { Address } from "@/lib/contracts";
import { addressSchema } from "@/lib/validation";
import { db } from "../db";
import { clearCart, lockCart, readLines } from "./cart";
import { StoreError } from "../errors";

type Purchase = {
  userId: string; requestId: string; buyerName: string; buyerEmail: string;
  shipping: Address; billing: Address; payment: { brand: string; last4: string };
};
type Authorize = (tx: Prisma.TransactionClient) => Promise<void>;
type OrderAction = { authorize: Authorize; allowAdminReview: boolean } | { reviewedSnapshot: string };
export const paymentReviewWindowMs = 30 * 60 * 1000;

const include = { items: { orderBy: { name: "asc" as const } } };

async function finalizeOrder(tx: Prisma.TransactionClient, ownerKey: string, purchase: Purchase, expectedTotal: number, action: OrderAction) {
  const key = { userId: purchase.userId, requestId: purchase.requestId };
  const existing = await tx.order.findUnique({ where: { userId_requestId: key }, include });
  if (existing) return existing;

  const lines = await readLines(ownerKey, tx);
  if (!lines.length) throw new StoreError(409, "Your cart is empty.");
  for (const { product, quantity } of lines) {
    if (!product.active || quantity > product.stock) throw new StoreError(409, `There is insufficient stock for ${product.name}. Update your cart and try again.`);
  }
  const total = lines.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  if (total !== expectedTotal) throw new StoreError(409, "Your bag total changed. Review the updated total and try again.");
  if (total > 2_147_483_647) throw new StoreError(409, "This cart exceeds the order limit. Remove items and try again.");

  const snapshot = () => createHash("sha256").update(JSON.stringify(lines.map(({ product, quantity, updatedAt }) =>
    [product.id, product.price, quantity, updatedAt.toISOString()]))).digest("hex");

  if ("reviewedSnapshot" in action) {
    if (snapshot() !== action.reviewedSnapshot) throw new StoreError(409, "The customer’s bag changed. Ask them to submit a new checkout.");
  } else {
    try { await action.authorize(tx); }
    catch (error) {
      if (!(error instanceof StoreError) || error.status !== 402) throw error;
      if (action.allowAdminReview) {
        const decline = { ...purchase, total, cartSnapshot: snapshot(), createdAt: new Date() };
        await tx.declinedPayment.upsert({ where: { userId_requestId: key }, create: decline, update: decline });
      } else {
        await tx.declinedPayment.deleteMany({ where: { ...key, orderId: null } });
      }
      // Return the error so the review request can commit without creating a sale.
      return error;
    }
  }

  // Product IDs are ordered to keep lock acquisition consistent across carts.
  const items = [];
  for (const { product, quantity } of lines) {
    const changed = await tx.product.updateMany({
      where: { id: product.id, active: true, price: product.price, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    if (changed.count !== 1) throw new StoreError(409, `Stock or price changed for ${product.name}. Review your cart and try again.`);
    items.push({ productId: product.id, name: product.name, price: product.price, quantity });
  }
  const order = await tx.order.create({ data: { ...purchase, total, items: { create: items } }, include });
  await tx.stockMovement.createMany({
    data: items.map(({ productId, quantity }) => ({ productId, delta: -quantity, reason: "Order placed" })),
  });
  await tx.declinedPayment.updateMany({
    where: key, data: { orderId: order.id, approvedByAdmin: "reviewedSnapshot" in action },
  });
  await clearCart(tx, ownerKey);
  return order;
}

export async function placeOrder(ownerKey: string, purchase: Purchase, expectedTotal: number, authorize: Authorize, allowAdminReview: boolean) {
  const result = await db.$transaction(async (tx) => {
    await lockCart(tx, ownerKey);
    return finalizeOrder(tx, ownerKey, purchase, expectedTotal, { authorize, allowAdminReview });
  });
  if (result instanceof StoreError) throw result;
  return result;
}

export const listDeclinedPayments = () => db.declinedPayment.findMany({
  orderBy: { createdAt: "desc" }, take: 50,
  select: { id: true, buyerName: true, buyerEmail: true, payment: true, total: true, createdAt: true, orderId: true, approvedByAdmin: true },
});

export async function approveDeclinedPayment(id: string, ownerKeyFor: (id: string) => string) {
  const owner = await db.declinedPayment.findUniqueOrThrow({ where: { id }, select: { userId: true } });
  const ownerKey = ownerKeyFor(owner.userId);
  const result = await db.$transaction(async (tx) => {
    await lockCart(tx, ownerKey);
    const attempt = await tx.declinedPayment.findUniqueOrThrow({ where: { id } });
    if (attempt.orderId) return tx.order.findUniqueOrThrow({ where: { id: attempt.orderId }, include });
    if (Date.now() - attempt.createdAt.getTime() >= paymentReviewWindowMs) {
      throw new StoreError(409, "This review expired. Ask the customer to submit a new checkout.");
    }
    const result = await finalizeOrder(tx, ownerKey, {
      userId: attempt.userId, requestId: attempt.requestId, buyerName: attempt.buyerName, buyerEmail: attempt.buyerEmail,
      shipping: addressSchema.parse(attempt.shipping), billing: addressSchema.parse(attempt.billing),
      payment: attempt.payment as Purchase["payment"],
    }, attempt.total, { reviewedSnapshot: attempt.cartSnapshot });
    return result;
  });
  if (result instanceof StoreError) throw result;
  return result;
}

export const markConfirmationSent = (id: string) => db.order.updateMany({
  where: { id, confirmationSentAt: null }, data: { confirmationSentAt: new Date() },
});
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

