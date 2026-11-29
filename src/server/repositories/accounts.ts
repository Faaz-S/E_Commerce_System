import { Prisma } from "@/generated/prisma/client";
import type { ProfileInput } from "@/lib/contracts";
import { db } from "../db";

const profileSelection = {
  id: true, name: true, email: true, role: true, phone: true,
  shipping: true, billing: true, payment: true, createdAt: true,
} satisfies Prisma.UserSelect;

const profileValues = (profile: ProfileInput) => ({
  ...profile,
  shipping: profile.shipping ?? Prisma.DbNull,
  billing: profile.billing ?? Prisma.DbNull,
  payment: profile.payment ?? Prisma.DbNull,
});

export const findCredentials = (email: string) => db.user.findUnique({ where: { email }, select: { id: true, passwordHash: true } });

export const createAccount = (profile: ProfileInput, passwordHash: string) => db.user.create({
  data: { ...profileValues(profile), passwordHash }, select: profileSelection,
});

export const updateAccount = (id: string, profile: ProfileInput, customersOnly = false) => db.user.update({
  where: { id, ...(customersOnly ? { role: "CUSTOMER" } : {}) }, data: profileValues(profile), select: profileSelection,
});

export const getCustomer = (id: string) => db.user.findUnique({ where: { id, role: "CUSTOMER" }, select: profileSelection });

export const listCustomers = () => db.user.findMany({
  where: { role: "CUSTOMER" }, orderBy: { name: "asc" },
  select: { id: true, name: true, email: true, phone: true, createdAt: true, _count: { select: { orders: true } } },
});

export const saveSession = (userId: string, tokenHash: string, expiresAt: Date) => db.session.create({ data: { userId, tokenHash, expiresAt } });

export const getSession = (tokenHash: string) => db.session.findUnique({
  where: { tokenHash, expiresAt: { gt: new Date() } }, select: { user: { select: profileSelection } },
});

export const dropSession = (tokenHash: string) => db.session.deleteMany({ where: { tokenHash } });

export const wishlist = async (userId: string) => {
  const items = await db.wishlist.findMany({ where: { userId, product: { active: true } }, include: { product: true }, orderBy: { createdAt: "desc" } });
  return items.map(({ product }) => product);
};

export const changeWishlist = (userId: string, productId: string, save: boolean) => save
  ? db.wishlist.upsert({ where: { userId_productId: { userId, productId } }, create: { userId, productId }, update: {} })
  : db.wishlist.deleteMany({ where: { userId, productId } });

