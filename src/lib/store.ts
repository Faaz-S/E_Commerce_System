export const categories = ["Laptops", "Smartphones", "Audio", "Gaming", "Wearables", "Accessories"] as const;
export const MAX_QUANTITY = 99;

export function money(cents: number) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(cents / 100);
}

export function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(new Date(value));
}

export function localDestination(value: string | null, fallback = "/account") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\t\r\n]/.test(value)) return fallback;
  if (URL.parse(value, "https://signal.example")?.origin !== "https://signal.example") return fallback;
  return value;
}

export const emptyAddress = { name: "", line1: "", line2: "", city: "", region: "", postal: "", country: "Canada" };
export const demoCards = {
  visa: { brand: "Visa", last4: "4242" },
  mastercard: { brand: "Mastercard", last4: "5556" },
} as const;

