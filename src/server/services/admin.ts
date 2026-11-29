import { randomBytes } from "node:crypto";
import type { z } from "zod";
import type { salesSchema } from "@/lib/validation";
import { filterOrders } from "../repositories/orders";

export function productSlug(name: string) {
  const base = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
  return `${base || "product"}-${randomBytes(4).toString("hex")}`;
}

export function salesRange({ from, to }: z.infer<typeof salesSchema>) {
  const until = to ? new Date(`${to}T00:00:00Z`) : undefined;
  if (until) until.setUTCDate(until.getUTCDate() + 1);
  return { from: from ? new Date(`${from}T00:00:00Z`) : undefined, until };
}

type SalesOrder = Awaited<ReturnType<typeof filterOrders>>[number];

export function summarizeSales(orders: SalesOrder[]) {
  const byDate = new Map<string, number>();
  let revenue = 0;
  let units = 0;
  for (const order of orders) {
    const date = order.createdAt.toISOString().slice(0, 10);
    byDate.set(date, (byDate.get(date) ?? 0) + order.total);
    revenue += order.total;
    units += order.items.reduce((sum, item) => sum + item.quantity, 0);
  }
  return {
    revenue, units, count: orders.length,
    days: [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, sales]) => ({ date, sales })),
  };
}

export function csvCell(value: string | number) {
  const text = String(value);
  const escaped = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + escaped.replace(/"/g, '""') + '"';
}

export function salesCsv(orders: SalesOrder[]) {
  const rows: (string | number)[][] = [["Order", "Date (UTC)", "Customer", "Email", "Product", "Quantity", "Unit price (CAD)", "Line total (CAD)"]];
  for (const order of orders) {
    for (const item of order.items) {
      rows.push([order.id, order.createdAt.toISOString(), order.buyerName, order.buyerEmail, item.name, item.quantity, (item.price / 100).toFixed(2), (item.price * item.quantity / 100).toFixed(2)]);
    }
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

