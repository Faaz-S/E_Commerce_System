import { cartAddSchema, cartQuantitySchema, checkoutSchema, idSchema } from "@/lib/validation";
import { endpoint, input, json } from "../http";
import { readLines, writeLine } from "../repositories/cart";
import { checkout, summarizeCart } from "../services/commerce";
import { cartIdentity, requireUser, setGuestCookie } from "../services/identity";
import { StoreError } from "../errors";
import { emailOrderConfirmation } from "../services/confirmation-email";

export const getCart = endpoint(async (request) => {
  const { ownerKey, guestToken } = await cartIdentity(request, true);
  const response = json(summarizeCart(ownerKey && !guestToken ? await readLines(ownerKey) : []));
  setGuestCookie(request, response, guestToken);
  return response;
});

export const addItem = endpoint(async (request) => {
  const { productId, quantity } = await input(request, cartAddSchema);
  const { ownerKey, guestToken } = await cartIdentity(request, true);
  const response = json(summarizeCart(await writeLine(ownerKey!, productId, quantity, "add")), 201);
  setGuestCookie(request, response, guestToken);
  return response;
});

export const setItem = endpoint(async (request, { params }) => {
  const { ownerKey } = await cartIdentity(request);
  if (!ownerKey) throw new StoreError(404, "This item is no longer in your cart.");
  const { quantity } = await input(request, cartQuantitySchema);
  return json(summarizeCart(await writeLine(ownerKey, idSchema.parse((await params).id), quantity, "set")));
});

export const removeItem = endpoint(async (request, { params }) => {
  const { ownerKey } = await cartIdentity(request);
  return json(summarizeCart(ownerKey ? await writeLine(ownerKey, idSchema.parse((await params).id), 0, "remove") : []));
});

export const confirmOrder = endpoint(async (request) => {
  const user = await requireUser(request, "CUSTOMER");
  const order = await checkout(user, await input(request, checkoutSchema));
  await emailOrderConfirmation(order);
  return json({ id: order.id }, 201);
});

