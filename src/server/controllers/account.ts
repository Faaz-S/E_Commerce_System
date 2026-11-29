import { endpoint, input, json } from "../http";
import { StoreError } from "../errors";
import { idSchema, loginSchema, profileSchema, registerSchema } from "@/lib/validation";
import * as accounts from "../repositories/accounts";
import * as orders from "../repositories/orders";
import * as identity from "../services/identity";
import { isAvailable } from "../repositories/catalog";

export const login = endpoint(async (request) => {
  const id = await identity.authenticate(await input(request, loginSchema));
  const response = json({ ok: true });
  await identity.signIn(request, response, id);
  return response;
});

export const register = endpoint(async (request) => {
  const user = await identity.register(await input(request, registerSchema));
  const response = json({ ok: true }, 201);
  await identity.signIn(request, response, user.id);
  return response;
});

export const logout = endpoint(async (request) => {
  const response = json({ ok: true });
  await identity.signOut(request, response);
  return response;
});

export const session = endpoint(async (request) => json({ user: await identity.currentUser(request) }));

export const profile = endpoint(async (request) => {
  const user = await identity.requireUser(request);
  return json({ user: await accounts.updateAccount(user.id, await input(request, profileSchema)) });
});

export const history = endpoint(async (request) => {
  const user = await identity.requireUser(request, "CUSTOMER");
  return json({ orders: await orders.customerOrders(user.id) });
});

export const order = endpoint(async (request, { params }) => {
  const { id: userId } = await identity.requireUser(request, "CUSTOMER");
  const order = await orders.getOrder(idSchema.parse((await params).id), userId);
  if (!order) throw new StoreError(404, "Order not found.");
  return json({ order });
});

export const wishlist = endpoint(async (request) => {
  const user = await identity.requireUser(request, "CUSTOMER");
  return json({ products: await accounts.wishlist(user.id) });
});

function wishlistChange(save: boolean) {
  return endpoint(async (request, { params }) => {
    const user = await identity.requireUser(request, "CUSTOMER");
    const id = idSchema.parse((await params).id);
    if (save && !await isAvailable(id)) throw new StoreError(404, "This product is no longer available.");
    await accounts.changeWishlist(user.id, id, save);
    return json({ saved: save });
  });
}

export const addWish = wishlistChange(true);
export const removeWish = wishlistChange(false);

