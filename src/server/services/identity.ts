import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import type { loginSchema, registerSchema } from "@/lib/validation";
import * as accounts from "../repositories/accounts";
import { mergeCarts } from "../repositories/cart";
import { hashPassword, verifyPassword } from "../password";
import { StoreError } from "../errors";

export const sessionCookie = "signal_session";
const guestCookie = "signal_cart";
const sessionAge = 60 * 60 * 24 * 7;
const guestAge = 60 * 60 * 24 * 30;
const newToken = () => randomBytes(32).toString("hex");
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const tokenFrom = (request: NextRequest, name: string) => {
  const token = request.cookies.get(name)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? token : undefined;
};
const cookieOptions = (request: NextRequest, maxAge: number) => ({
  httpOnly: true, sameSite: "lax" as const, secure: request.nextUrl.protocol === "https:" || process.env.VERCEL === "1", path: "/", maxAge,
});

export async function sessionUser(token: string | undefined) {
  return token && /^[a-f0-9]{64}$/.test(token) ? (await accounts.getSession(digest(token)))?.user ?? null : null;
}

export function currentUser(request: NextRequest) {
  return sessionUser(tokenFrom(request, sessionCookie));
}

export async function requireUser(request: NextRequest, role?: "ADMIN" | "CUSTOMER") {
  const user = await currentUser(request);
  if (!user) throw new StoreError(401, "Please sign in to continue.");
  if (role && user.role !== role) throw new StoreError(403, "You do not have access to this action.");
  return user;
}

export async function authenticate({ email, password }: z.infer<typeof loginSchema>) {
  const user = await accounts.findCredentials(email);
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid) throw new StoreError(401, "Email or password is incorrect.");
  return user.id;
}

export async function register({ password, ...profile }: z.infer<typeof registerSchema>) {
  return accounts.createAccount(profile, await hashPassword(password));
}

export const accountCart = (userId: string) => `user:${userId}`;
const guestCart = (token: string) => `guest:${digest(token)}`;

export async function cartIdentity(request: NextRequest, createGuest = false) {
  const user = await currentUser(request);
  if (user) return { ownerKey: accountCart(user.id) };
  const token = tokenFrom(request, guestCookie);
  if (token) return { ownerKey: guestCart(token) };
  if (!createGuest) return {};
  const guestToken = newToken();
  return { ownerKey: guestCart(guestToken), guestToken };
}

export function setGuestCookie(request: NextRequest, response: NextResponse, token?: string) {
  if (token) response.cookies.set(guestCookie, token, cookieOptions(request, guestAge));
}

export async function signIn(request: NextRequest, response: NextResponse, userId: string) {
  const guestToken = tokenFrom(request, guestCookie);
  if (guestToken) await mergeCarts(guestCart(guestToken), accountCart(userId));
  const priorToken = tokenFrom(request, sessionCookie);
  if (priorToken) await accounts.dropSession(digest(priorToken));
  const token = newToken();
  await accounts.saveSession(userId, digest(token), new Date(Date.now() + sessionAge * 1000));
  response.cookies.set(sessionCookie, token, cookieOptions(request, sessionAge));
  if (guestToken) response.cookies.set(guestCookie, "", cookieOptions(request, 0));
}

export async function signOut(request: NextRequest, response: NextResponse) {
  const token = tokenFrom(request, sessionCookie);
  if (token) await accounts.dropSession(digest(token));
  response.cookies.set(sessionCookie, "", cookieOptions(request, 0));
}

