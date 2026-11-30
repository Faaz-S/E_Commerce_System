import { z } from "zod";
import { categories, MAX_QUANTITY } from "./store";

const required = (label: string, max = 100) => z.string().trim().min(1, label + " is required.").max(max);
const optionalText = (max: number) => z.string().trim().max(max);
export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
export const passwordSchema = z.string().min(8, "Use at least 8 characters for the password.").max(128);
export const idSchema = z.string().trim().min(1).max(64);
export const addressSchema = z.object({
  name: required("Recipient name"),
  line1: required("Street address"),
  line2: optionalText(100),
  city: required("City"),
  region: required("Province, state or region"),
  postal: required("Postal or ZIP code", 20),
  country: required("Country", 60),
});
export const paymentSchema = z.enum(["visa", "mastercard"]);
export const profileSchema = z.object({
  name: required("Name"),
  email: emailSchema,
  phone: optionalText(32),
  shipping: addressSchema.nullable(),
  billing: addressSchema.nullable(),
  payment: paymentSchema.nullable(),
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export const registerSchema = profileSchema.extend({ password: passwordSchema });
export const cartAddSchema = z.object({ productId: idSchema, quantity: z.number().int().min(1).max(MAX_QUANTITY) });
export const cartQuantitySchema = z.object({ quantity: z.number().int().min(1).max(MAX_QUANTITY) });
export const checkoutSchema = z.object({
  requestId: z.uuid(),
  expectedTotal: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  shipping: addressSchema,
  billing: addressSchema,
  payment: paymentSchema,
  // "auto" lets the payment service's rule decide; "approve"/"decline" force a test result.
  outcome: z.enum(["auto", "approve", "decline"]).default("auto"),
  allowAdminReview: z.boolean().default(false),
});
export const paymentAuthorizeSchema = z.object({
  amount: z.number().int().min(1).max(2_147_483_647),
  card: paymentSchema,
  testOutcome: z.enum(["approve", "decline"]).optional(),
});
const productImage = z.string().trim().max(500).refine((value) => {
  if (/^\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|webp|png|avif)$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}, "Use an HTTPS image URL or an included /images/ file.");
export const productSchema = z.object({
  name: required("Product name", 120),
  brand: required("Brand", 60),
  category: z.enum(categories),
  description: required("Description", 2000),
  quality: required("Condition", 60),
  image: productImage,
  price: z.number().int().min(1).max(10_000_000),
  stock: z.number().int().min(0).max(100_000),
  featured: z.boolean(),
});
export const productEditSchema = productSchema.partial().extend({ expectedStock: z.number().int().min(0).max(100_000).optional() });
export const reviewSchema = z.object({ stars: z.number().int().min(1).max(5), comment: required("Review", 1000) });
export const catalogSchema = z.object({
  q: optionalText(100).optional(),
  category: z.enum(categories).optional(),
  brand: optionalText(60).optional(),
  sort: z.enum(["featured", "price-asc", "price-desc", "name"]).default("featured"),
});
export const salesSchema = z.object({
  customer: optionalText(254).optional(),
  product: optionalText(120).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(({ from, to }) => !from || !to || from <= to, { message: "Start date must be on or before end date." });

