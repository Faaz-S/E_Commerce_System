import { money } from "@/lib/store";
import { markConfirmationSent } from "../repositories/orders";

type ConfirmationOrder = {
  id: string; buyerName: string; buyerEmail: string; total: number;
  items: { name: string; quantity: number; price: number }[];
};

export async function sendConfirmation(order: ConfirmationOrder, config: { key: string; from: string }, send = fetch) {
  const reference = "#" + order.id.slice(-8).toUpperCase();
  const items = order.items.map((item) => `${item.quantity} × ${item.name} — ${money(item.quantity * item.price)}`);
  const text = [
    `Hi ${order.buyerName},`, "", `Your Signal Supply demo order ${reference} is confirmed.`,
    "", ...items, "", `Total (CAD): ${money(order.total)}`, "", "This was a simulated payment.",
  ].join("\n");
  const response = await send("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(4500),
    headers: {
      Authorization: "Bearer " + config.key,
      "Content-Type": "application/json",
      "Idempotency-Key": "order-confirmation/" + order.id,
    },
    body: JSON.stringify({ from: config.from, to: [order.buyerEmail], subject: `Signal Supply order ${reference} confirmed`, text }),
  });
  if (!response.ok) throw new Error("Confirmation email provider did not accept the request.");
}

export async function emailOrderConfirmation(order: ConfirmationOrder & { confirmationSentAt: Date | null; createdAt: Date }) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_EMAIL_FROM?.trim();
  // Retries stay within the provider's idempotency window.
  if (!key || !from || order.confirmationSentAt || Date.now() - order.createdAt.getTime() >= 86_400_000) return;
  try {
    await sendConfirmation(order, { key, from });
    await markConfirmationSent(order.id);
  } catch {
    console.warn("Order confirmation email could not be recorded or sent.");
  }
}

