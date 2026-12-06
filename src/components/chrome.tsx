"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Heart, Search, ShoppingBag, UserRound, Zap } from "lucide-react";
import { Suspense, useState, type FormEvent } from "react";
import { categories } from "@/lib/store";
import { useShop } from "./shop";

export function Brand() {
  return <Link href="/" className="brand" aria-label="Signal Supply home"><span><Zap size={19} fill="currentColor" strokeWidth={2.4} /></span>Signal<span className="brand-dot">.</span>Supply</Link>;
}

function PrimaryNavigation({ category, admin }: { category?: string; admin: boolean }) {
  return <nav aria-label="Primary navigation" className="nav-primary">
    <Link href="/catalog" aria-current={category === "" ? "page" : undefined}>Shop all</Link>
    <Link href="/catalog?category=Audio" aria-current={category === "Audio" ? "page" : undefined}>Audio</Link>
    <Link href="/catalog?category=Gaming" aria-current={category === "Gaming" ? "page" : undefined}>Gaming</Link>
    {admin && <Link href="/admin">Admin</Link>}
  </nav>;
}

function CatalogNavigation({ admin }: { admin: boolean }) {
  const params = useSearchParams();
  return <PrimaryNavigation category={params.get("category") ?? ""} admin={admin} />;
}

export function Header() {
  const { cart, user } = useShop();
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const admin = user?.role === "ADMIN";
  function submit(event: FormEvent) {
    event.preventDefault();
    router.push(search.trim() ? "/catalog?q=" + encodeURIComponent(search.trim()) : "/catalog");
    setSearch("");
  }

  return <header className="site-header">
    <div className="wrap nav-main">
      <Brand />
      {pathname === "/catalog"
        ? <Suspense fallback={<PrimaryNavigation admin={admin} />}><CatalogNavigation admin={admin} /></Suspense>
        : <PrimaryNavigation admin={admin} />}
      <form className="nav-search" onSubmit={submit} role="search">
        <Search aria-hidden size={17} />
        <input aria-label="Search store" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search gear" maxLength={100} />
      </form>
      <div className="nav-actions">
        <Link className="icon-link" href="/wishlist" aria-label="Wishlist" title="Wishlist"><Heart size={21} /></Link>
        <Link className="icon-link" href={user ? "/account" : "/login"} aria-label={user ? "My account" : "Sign in"} title="Account"><UserRound size={21} /></Link>
        <Link className="icon-link" href="/cart" aria-label={`Shopping bag, ${cart.count} ${cart.count === 1 ? "item" : "items"}`} title="Shopping bag"><ShoppingBag size={21} /><b aria-hidden>{cart.count > 999 ? "999+" : cart.count}</b></Link>
      </div>
    </div>
  </header>;
}

export function Footer() {
  return <footer className="site-footer">
    <div className="wrap footer-inner">
      <div><Brand /><p>Electronics for work, play, and everything in between.</p></div>
      <nav aria-label="Shop categories">{categories.map((category) => <Link key={category} href={`/catalog?category=${encodeURIComponent(category)}`}>{category}</Link>)}</nav>
      <div className="footer-course"><Link href="/help" className="text-link">Store help</Link><br />EECS 4413 project<br />Prices in CAD · Simulated checkout</div>
    </div>
  </footer>;
}

