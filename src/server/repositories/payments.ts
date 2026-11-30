import type { Prisma } from "@/generated/prisma/client";
import { db } from "../db";

// DAO for the mock payment service. It only stores and reads authorization
// records; the approve/decline rule lives in services/payment.ts.

type Connection = Prisma.TransactionClient;

/** Records a new payment request and returns its row. The row's ID is the request number. */
export function createAuthorization(data: { amount: number; cardBrand: string; cardLast4: string }, conn: Connection = db) {
  return conn.paymentAuthorization.create({ data });
}

/** Saves the service's decision for a request. */
export function recordDecision(id: number, approved: boolean, decidedBy: string, conn: Connection = db) {
  return conn.paymentAuthorization.update({ where: { id }, data: { approved, decidedBy } });
}
