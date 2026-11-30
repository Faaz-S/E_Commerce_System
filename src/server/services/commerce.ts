import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import type { Cart } from "@/lib/contracts";
import type { checkoutSchema } from "@/lib/validation";
import { demoCards } from "@/lib/store";
import { StoreError } from "../errors";
import { readLines } from "../repositories/cart";
import { placeOrder } from "../repositories/orders";
import { accountCart, requireUser } from "./identity";
import { authorizePayment, DECLINE_MESSAGE } from "./payment";

export function summarizeCart(items: Awaited<ReturnType<typeof readLines>>): Cart {
  return {
    items: items.map(({ product, quantity }) => ({ product: product.active ? product : { ...product, stock: 0 }, quantity })),
    count: items.reduce((sum, entry) => sum + entry.quantity, 0),
    total: items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0),
  };
}

type Buyer = Awaited<ReturnType<typeof requireUser>>;

export function checkout(buyer: Buyer, input: z.infer<typeof checkoutSchema>) {
  // Runs inside the checkout transaction, after stock and total checks pass.
  // A decline throws 402, which leaves the cart, stock and order history unchanged.
  const charge = async (tx: Prisma.TransactionClient) => {
    const result = await authorizePayment({
      amount: input.expectedTotal,
      card: input.payment,
      testOutcome: input.outcome === "auto" ? undefined : input.outcome,
    }, tx);
    if (!result.approved) throw new StoreError(402, DECLINE_MESSAGE);
  };
  return placeOrder(accountCart(buyer.id), {
    userId: buyer.id,
    requestId: input.requestId,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    shipping: input.shipping,
    billing: input.billing,
    payment: demoCards[input.payment],
  }, input.expectedTotal, charge, input.allowAdminReview);
}

