import type { z } from "zod";
import type { addressSchema, paymentSchema, profileSchema } from "./validation";

export type Address = z.infer<typeof addressSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type User = ProfileInput & { id: string; role: "CUSTOMER" | "ADMIN"; createdAt: string };
export type Product = {
  id: string; slug: string; name: string; brand: string; category: string; description: string;
  quality: string; image: string; price: number; stock: number; featured: boolean; active: boolean;
  rating?: { average: number; count: number };
};
export type Cart = {
  items: { product: Product; quantity: number }[];
  count: number;
  total: number;
};
export type Review = { userId: string; name: string; stars: number; comment: string; createdAt: string };
export type Order = {
  id: string; buyerName: string; buyerEmail: string; createdAt: string; total: number;
  shipping: Address; billing: Address; payment: { brand: string; last4: string };
  confirmationSentAt: string | null;
  items: { id: string; productId: string; name: string; price: number; quantity: number }[];
};
export type SalesSummary = { revenue: number; units: number; count: number; days: { date: string; sales: number }[] };

