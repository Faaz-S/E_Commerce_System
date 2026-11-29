import "dotenv/config";
import { demoCards } from "../src/lib/store";
import { hashPassword } from "../src/server/password";
import { db } from "../src/server/db";
const products = [
  { slug: "macbook-air-13", name: "MacBook Air 13″", brand: "Apple", category: "Laptops", price: 139900, stock: 14, image: "laptop", featured: true, description: "A portable 13-inch notebook with a sharp Retina display, quiet fanless design, and all-day battery life for class or work." },
  { slug: "zenbook-14-oled", name: "Zenbook 14 OLED", brand: "ASUS", category: "Laptops", price: 119900, stock: 4, image: "laptop2", featured: false, description: "A slim 14-inch laptop with a vivid OLED display, 16 GB of memory, and a 512 GB SSD." },
  { slug: "google-pixel-8", name: "Pixel 8", brand: "Google", category: "Smartphones", price: 64900, stock: 12, image: "phone", featured: true, description: "An unlocked 128 GB smartphone with a 6.2-inch display and dependable low-light photos." },
  { slug: "iphone-15", name: "iPhone 15", brand: "Apple", category: "Smartphones", price: 89900, stock: 8, image: "phone2", featured: false, description: "An unlocked 128 GB smartphone with USB-C charging, a 6.1-inch display, and a 48 MP main camera." },
  { slug: "sony-wh-1000xm5", name: "WH-1000XM5 Headphones", brand: "Sony", category: "Audio", price: 39999, stock: 13, image: "headphones", featured: true, description: "Wireless over-ear headphones with active noise cancellation, adjustable ambient sound, and up to 30 hours of listening." },
  { slug: "airpods-pro-2", name: "AirPods Pro (2nd Gen)", brand: "Apple", category: "Audio", price: 27999, stock: 5, image: "earbuds", featured: true, description: "Compact wireless earbuds with active noise cancellation, a transparency mode, and a pocket-sized charging case." },
  { slug: "jbl-flip-6", name: "Flip 6 Bluetooth Speaker", brand: "JBL", category: "Audio", price: 14999, stock: 18, image: "speaker", featured: false, description: "A portable wireless speaker with an IP67-rated shell and up to 12 hours of playback." },
  { slug: "keychron-k2", name: "K2 Mechanical Keyboard", brand: "Keychron", category: "Gaming", price: 11999, stock: 5, image: "keyboard", featured: true, description: "A compact 75% wireless mechanical keyboard with tactile switches, backlighting, and a wired USB-C mode." },
  { slug: "logitech-g305", name: "G305 Wireless Gaming Mouse", brand: "Logitech", category: "Gaming", price: 5999, stock: 23, image: "mouse", featured: false, description: "A lightweight wireless mouse with six programmable buttons and a high-precision optical sensor." },
  { slug: "garmin-vivoactive-5", name: "vívoactive 5", brand: "Garmin", category: "Wearables", price: 32999, stock: 10, image: "watch", featured: false, description: "An AMOLED fitness smartwatch for tracking workouts, recovery, sleep, and everyday activity." },
  { slug: "apple-watch-se", name: "Apple Watch SE", brand: "Apple", category: "Wearables", price: 31900, stock: 0, image: "watch2", featured: false, description: "A lightweight GPS smartwatch with activity tracking, notifications, and emergency features." },
  { slug: "dell-ultrasharp-27", name: "UltraSharp 27″ Monitor", brand: "Dell", category: "Accessories", price: 44999, stock: 7, image: "display", featured: false, description: "A 27-inch QHD desk display with an adjustable stand and a USB-C connection for supported laptops." },
];

const names = {
  customer: process.env.SEED_CUSTOMER_EMAIL || "customer@signal.example",
  admin: process.env.SEED_ADMIN_EMAIL || "admin@signal.example",
};
const passwords = {
  customer: process.env.SEED_CUSTOMER_PASSWORD || "SignalCustomer!26",
  admin: process.env.SEED_ADMIN_PASSWORD || "SignalAdmin!26",
};
const address = { name: "Morgan Chen", line1: "100 Demo Lane", line2: "", city: "Toronto", region: "ON", postal: "M5V 1A1", country: "Canada" };

async function main() {
  for (const role of ["CUSTOMER", "ADMIN"] as const) {
    const key = role === "ADMIN" ? "admin" : "customer";
    const emailProvided = Boolean(process.env[role === "ADMIN" ? "SEED_ADMIN_EMAIL" : "SEED_CUSTOMER_EMAIL"]);
    const passwordProvided = Boolean(process.env[role === "ADMIN" ? "SEED_ADMIN_PASSWORD" : "SEED_CUSTOMER_PASSWORD"]);
    if (emailProvided !== passwordProvided || (passwordProvided && passwords[key].length < 12)) {
      throw new Error("Set both custom seed email and password together. Use at least 12 characters for custom seed passwords.");
    }
  }
  const emails = { customer: names.customer.trim().toLowerCase(), admin: names.admin.trim().toLowerCase() };
  if (emails.customer === emails.admin) throw new Error("Seed customer and admin emails must be different.");

  for (const { image, ...data } of products) {
    await db.product.upsert({
      where: { slug: data.slug }, update: {},
      create: { ...data, image: `/images/${image}.jpg`, quality: "New", movements: { create: { delta: data.stock, reason: "Seed inventory" } } },
    });
  }

  const buyer = await db.user.upsert({
    where: { email: emails.customer }, update: {},
    create: { email: emails.customer, role: "CUSTOMER", name: "Morgan Chen", phone: "416-555-0141",
      passwordHash: await hashPassword(passwords.customer), shipping: address, billing: address, payment: "visa" },
  });
  const admin = await db.user.upsert({
    where: { email: emails.admin }, update: {},
    create: { email: emails.admin, role: "ADMIN", name: "Signal Store Admin", passwordHash: await hashPassword(passwords.admin) },
  });
  if (buyer.role !== "CUSTOMER" || admin.role !== "ADMIN") throw new Error("A seed email belongs to an account with a different role.");

  const sampleSales = [
    { slug: "macbook-air-13", quantity: 2, daysAgo: 7 },
    { slug: "sony-wh-1000xm5", quantity: 3, daysAgo: 4 },
    { slug: "google-pixel-8", quantity: 2, daysAgo: 2 },
    { slug: "keychron-k2", quantity: 1, daysAgo: 1 },
  ];
  for (const [index, { slug, quantity, daysAgo }] of sampleSales.entries()) {
    const requestId = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
    await db.$transaction(async (tx) => {
      const exists = await tx.order.findUnique({ where: { userId_requestId: { userId: buyer.id, requestId } } });
      if (exists) return;
      const product = await tx.product.findUnique({ where: { slug, active: true } });
      if (!product) return;
      const change = await tx.product.updateMany({ where: { id: product.id, stock: { gte: quantity }, active: true }, data: { stock: { decrement: quantity } } });
      if (!change.count) return;
      const createdAt = new Date(Date.now() - daysAgo * 86_400_000);
      await tx.order.create({ data: {
        buyerName: buyer.name, buyerEmail: buyer.email, userId: buyer.id, requestId, createdAt,
        shipping: address, billing: address, payment: demoCards.visa, total: product.price * quantity,
        items: { create: { productId: product.id, name: product.name, price: product.price, quantity } },
      } });
      await tx.stockMovement.create({ data: { productId: product.id, delta: -quantity, reason: "Seed order", createdAt } });
    });
  }
  const headphones = await db.product.findUniqueOrThrow({ where: { slug: "sony-wh-1000xm5" } });
  await db.review.upsert({
    where: { userId_productId: { userId: buyer.id, productId: headphones.id } }, update: {},
    create: { userId: buyer.id, productId: headphones.id, stars: 5, comment: "The noise cancellation makes a big difference when I study on the train." },
  });
  console.log(`Seed complete. ${products.length} catalogue entries, demo accounts, and sample sales are available.`);
}

void main().catch((error) => {
  console.error("Seed failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
}).finally(() => db.$disconnect());

