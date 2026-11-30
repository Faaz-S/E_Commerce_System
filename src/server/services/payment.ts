import type { Prisma } from "@/generated/prisma/client";
import { demoCards } from "@/lib/store";
import { db } from "../db";
import { createAuthorization, recordDecision } from "../repositories/payments";

/**
 * Mock payment service.
 *
 * It stands in for a real card processor. Each request gets a request number
 * from the database, and a rule decides whether to approve it:
 *
 * - "every-third"     (default): decline every 3rd request (3, 6, 9, …), approve the rest.
 * - "forced-approve"  / "forced-decline": a tester asked for a fixed result, like a
 *   processor's test card numbers. The automated tests use these so they don't
 *   depend on the shared request counter.
 *
 * Checkout calls authorizePayment() directly, and POST /api/payments/authorize
 * exposes the same service over REST.
 */

export const DECLINE_EVERY = 3;
export const DECLINE_MESSAGE = "Credit Card Authorization Failed.";

export type TestOutcome = "approve" | "decline";
export type DecidedBy = "every-third" | "forced-approve" | "forced-decline";
export type CardKey = keyof typeof demoCards;

export type PaymentRequest = {
  amount: number;          // in cents
  card: CardKey;           // a preset demo card, never a real card number
  testOutcome?: TestOutcome;
};

export type PaymentResult = {
  authorizationId: number;
  approved: boolean;
  decidedBy: DecidedBy;
  message: string;
};

/** The approve/decline rule. Pure, so it can be unit-tested without a database. */
export function decide(requestNumber: number, testOutcome?: TestOutcome): { approved: boolean; decidedBy: DecidedBy } {
  if (testOutcome === "approve") return { approved: true, decidedBy: "forced-approve" };
  if (testOutcome === "decline") return { approved: false, decidedBy: "forced-decline" };
  return { approved: requestNumber % DECLINE_EVERY !== 0, decidedBy: "every-third" };
}

/**
 * Authorizes a payment and records the result.
 * Pass a transaction as `conn` to record it as part of a checkout.
 */
export async function authorizePayment(request: PaymentRequest, conn: Prisma.TransactionClient = db): Promise<PaymentResult> {
  const card = demoCards[request.card];
  const record = await createAuthorization({ amount: request.amount, cardBrand: card.brand, cardLast4: card.last4 }, conn);
  const { approved, decidedBy } = decide(record.id, request.testOutcome);
  await recordDecision(record.id, approved, decidedBy, conn);
  return { authorizationId: record.id, approved, decidedBy, message: approved ? "Approved" : DECLINE_MESSAGE };
}
