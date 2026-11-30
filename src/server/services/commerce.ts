import type { z } from "zod";
import type { Cart } from "@/lib/contracts";
import type { checkoutSchema } from "@/lib/validation";
import { demoCards } from "@/lib/store";
import { StoreError } from "../errors";
import { readLines } from "../repositories/cart";
import { placeOrder } from "../repositories/orders";
import { accountCart, requireUser } from "./identity";

export function summarizeCart(items: Awaited<ReturnType<typeof readLines>>): Cart {
  return {
    items: items.map(({ product, quantity }) => ({ product: product.active ? product : { ...product, stock: 0 }, quantity })),
    count: items.reduce((sum, entry) => sum + entry.quantity, 0),
    total: items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0),
  };
}

export function simulatePayment(outcome: "approve" | "decline") {
  if (outcome === "decline") throw new StoreError(402, "Credit Card Authorization Failed.");
}

type Buyer = Awaited<ReturnType<typeof requireUser>>;

export function checkout(buyer: Buyer, input: z.infer<typeof checkoutSchema>) {
  return placeOrder(accountCart(buyer.id), {
    userId: buyer.id,
    requestId: input.requestId,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    shipping: input.shipping,
    billing: input.billing,
    payment: demoCards[input.payment],
  }, input.expectedTotal, () => simulatePayment(input.outcome), input.allowAdminReview);
}

