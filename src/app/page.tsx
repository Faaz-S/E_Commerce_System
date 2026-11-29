import Image from "next/image";
import Link from "next/link";
import { Cable, Gamepad2, Headphones, Laptop, Smartphone, Watch } from "lucide-react";
import { Featured } from "@/components/catalog";
import { categories } from "@/lib/store";

const categoryIcons = [Laptop, Smartphone, Headphones, Gamepad2, Watch, Cable];

export default function HomePage() {
  return <>
    <section className="hero">
      <Image src="/images/hero.jpg" alt="" fill preload sizes="100vw" />
      <div className="hero-shade" />
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <span className="eyebrow hero-kicker">Electronics &amp; accessories</span>
          <h1>Upgrade your<br />everyday.</h1>
          <p>From a sharper setup to better sound, find the gear that fits how you work and play.</p>
          <div className="actions"><Link className="button hero-primary" href="/catalog">Shop all gear</Link><Link className="button hero-secondary" href="#featured">See featured gear</Link></div>
        </div>
      </div>
    </section>
    <div className="wrap storefront">
      <section aria-labelledby="categories"><h2 id="categories">Shop by category</h2>
        <div className="category-grid">{categories.map((category, index) => {
          const Icon = categoryIcons[index];
          return <Link className="category-card" key={category} href={`/catalog?category=${encodeURIComponent(category)}`}><Icon aria-hidden size={24} />{category}</Link>;
        })}</div>
      </section>
      <section id="featured" aria-labelledby="featured-heading">
        <div className="section-heading"><h2 id="featured-heading">Featured gear</h2><Link className="text-link" href="/catalog">View all products</Link></div>
        <Featured />
      </section>
    </div>
  </>;
}

