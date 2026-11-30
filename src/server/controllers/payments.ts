import { idSchema } from "@/lib/validation";
import { endpoint, json } from "../http";
import { approveDeclinedPayment, listDeclinedPayments, paymentReviewWindowMs } from "../repositories/orders";
import { emailOrderConfirmation } from "../services/confirmation-email";
import { accountCart, requireUser } from "../services/identity";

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

