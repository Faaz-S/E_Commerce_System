import type { Metadata } from "next";
import { Footer, Header } from "@/components/chrome";
import { ShopProvider } from "@/components/shop";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Signal Supply — Electronics & everyday gear", template: "%s | Signal Supply" },
  description: "Shop laptops, audio, gaming gear, and everyday electronics from Signal Supply.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-CA"><body><a className="skip-link" href="#main">Skip to content</a><ShopProvider><Header /><main id="main">{children}</main><Footer /></ShopProvider></body></html>;
}

