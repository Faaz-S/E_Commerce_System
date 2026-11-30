import { idSchema, paymentAuthorizeSchema } from "@/lib/validation";
import { endpoint, input, json } from "../http";
import { approveDeclinedPayment, listDeclinedPayments, paymentReviewWindowMs } from "../repositories/orders";
import { emailOrderConfirmation } from "../services/confirmation-email";
import { accountCart, requireUser } from "../services/identity";
import { authorizePayment } from "../services/payment";

// POST /api/payments/authorize: the mock payment service's REST API.
// Requires a signed-in account so anonymous traffic can't move the request counter.
// Approved -> 201, declined -> 402. Both return the authorization record.
export const authorize = endpoint(async (request) => {
  await requireUser(request);
  const result = await authorizePayment(await input(request, paymentAuthorizeSchema));
  return json(result.approved ? result : { error: result.message, ...result }, result.approved ? 201 : 402);
});

export const paymentReviews = endpoint(async (request) => {
  await requireUser(request, "ADMIN");
  const attempts = await listDeclinedPayments();
  const now = Date.now();
  return json({ attempts: attempts.map((attempt) => ({
    ...attempt,
    status: attempt.orderId ? (attempt.approvedByAdmin ? "Approved by admin" : "Retried by customer")
      : now - attempt.createdAt.getTime() >= paymentReviewWindowMs ? "Expired" : "Pending",
  })) });
});

export const approvePayment = endpoint(async (request, { params }) => {
  await requireUser(request, "ADMIN");
  const order = await approveDeclinedPayment(idSchema.parse((await params).id), accountCart);
  await emailOrderConfirmation(order);
  return json({ id: order.id });
});
