"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Cart, Product, User } from "@/lib/contracts";
import { money } from "@/lib/store";

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function api<T>(path: string, method = "GET", payload?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method, signal, cache: "no-store",
    ...(payload instanceof FormData ? { body: payload } : payload === undefined ? {}
      : { body: JSON.stringify(payload), headers: { "Content-Type": "application/json" } }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.error ?? "The store could not complete this request.", response.status);
  return data as T;
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function useResource<T>(path: string | null) {
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([path, revision]);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, "GET", undefined, controller.signal)
      .then((data) => setResult({ key, data }))
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key, error: message(error) });
      });
    return () => controller.abort();
  }, [path, key]);
  const current = result?.key === key ? result : undefined;
  return { data: current?.data, error: current?.error, loading: Boolean(path) && !current, reload: () => setRevision((value) => value + 1) };
}

const emptyCart: Cart = { items: [], count: 0, total: 0 };
function withTotals(items: Cart["items"]): Cart {
  return {
    items, count: items.reduce((n, item) => n + item.quantity, 0),
    total: items.reduce((n, item) => n + item.quantity * item.product.price, 0),
  };
}

type Shop = {
  user: User | null | undefined;
  setUser: (user: User | null) => void;
  cart: Cart;
  cartReady: boolean;
  cartBusy: boolean;
  accountError: string;
  cartError: string;
  reloadCart: () => Promise<void>;
  add: (product: Product, quantity: number) => Promise<void>;
  change: (product: Product, quantity: number) => Promise<void>;
  logout: () => Promise<void>;
  notice: (text: string) => void;
};

const ShopContext = createContext<Shop | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<Shop["user"]>(undefined);
  const [cart, setCart] = useState(emptyCart);
  const [cartReady, setCartReady] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [cartError, setCartError] = useState("");
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const busy = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    api<{ user: User | null }>("/api/account", "GET", undefined, controller.signal).then(({ user }) => setUser(user))
      .catch((error) => { if (!controller.signal.aborted) { setUser(null); setAccountError(message(error)); } });
    api<Cart>("/api/cart", "GET", undefined, controller.signal).then(setCart)
      .catch((error) => { if (!controller.signal.aborted) setCartError(message(error)); })
      .finally(() => { if (!controller.signal.aborted) setCartReady(true); });
    return () => { controller.abort(); clearTimeout(timer.current); };
  }, []);

  function notice(text: string) {
    setToast(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3500);
  }

  async function reloadCart() {
    try {
      setCart(await api<Cart>("/api/cart"));
      setCartError("");
    } catch (error) {
      setCartError(message(error));
    }
  }

  async function mutate(product: Product, quantity: number, adding: boolean) {
    if (busy.current) throw new Error("Wait for the cart update to finish.");
    busy.current = true;
    setCartBusy(true);
    setCartError("");
    const previous = cart;
    const existing = cart.items.find((line) => line.product.id === product.id);
    const nextQuantity = adding ? (existing?.quantity ?? 0) + quantity : quantity;
    const next = cart.items.filter((line) => line.product.id !== product.id);
    if (nextQuantity > 0) next.splice(existing ? cart.items.indexOf(existing) : next.length, 0, { product, quantity: nextQuantity });
    setCart(withTotals(next));
    const lineUrl = "/api/cart/" + encodeURIComponent(product.id);
    try {
      const confirmed = adding ? await api<Cart>("/api/cart", "POST", { productId: product.id, quantity })
        : quantity ? await api<Cart>(lineUrl, "PATCH", { quantity }) : await api<Cart>(lineUrl, "DELETE");
      setCart(confirmed);
      if (adding) notice(`Added to bag · ${money(product.price * quantity)}`);
    } catch (error) {
      setCart(previous);
      if (error instanceof ApiError && error.status === 409) await reloadCart();
      throw error;
    } finally {
      busy.current = false;
      setCartBusy(false);
    }
  }

  async function logout() {
    if (busy.current) throw new Error("Wait for the cart update to finish.");
    await api("/api/auth/logout", "POST");
    setUser(null);
    await reloadCart();
    router.push("/");
    router.refresh();
    notice("Signed out.");
  }

  return <ShopContext.Provider value={{
    user, setUser, cart, cartReady, cartBusy, accountError, cartError, reloadCart,
    add: (product, quantity) => mutate(product, quantity, true),
    change: (product, quantity) => mutate(product, quantity, false), logout, notice,
  }}>
    {children}
    <div aria-live="polite" role="status" className={toast ? "toast" : "sr-only"}>{toast}</div>
  </ShopContext.Provider>;
}

export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("ShopProvider is required.");
  return value;
}

