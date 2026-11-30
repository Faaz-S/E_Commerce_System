import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Star } from "lucide-react";
import type { ReactNode } from "react";
import type { Product } from "@/lib/contracts";
import { money } from "@/lib/store";
import type { FieldErrors } from "./form-feedback";

export function Alert({ children, id, focusRef }: { children?: ReactNode; id?: string; focusRef?: React.Ref<HTMLDivElement> }) {
  return children ? <div className="alert" role="alert" id={id} ref={focusRef} tabIndex={focusRef ? -1 : undefined}>{children}</div> : null;
}

export function fieldErrorId(name: string) {
  return `field-${name}-error`;
}

export function FieldError({ name, errors }: { name: string; errors: FieldErrors }) {
  return errors[name] ? <span id={fieldErrorId(name)} className="field-error">{errors[name]}</span> : null;
}

export function FormField({ name, label, errors, className, children }: {
  name: string; label: string; errors: FieldErrors; className?: string; children: ReactNode;
}) {
  return <div className={className}><label>{label}{children}</label><FieldError name={name} errors={errors} /></div>;
}

export function Loading() {
  return <p role="status" className="loading">Loading…</p>;
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><p>{children}</p>{action}</div>;
}

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="page-heading"><h1>{title}</h1>{children}</div>;
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link>{items.map(({ label, href }) =>
    <span key={label}><ChevronRight size={14} aria-hidden />{href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}</span>
  )}</nav>;
}

export function ProductImage({ product, priority = false }: { product: Pick<Product, "image" | "name">; priority?: boolean }) {
  return <Image src={product.image} alt={product.name} fill preload={priority} sizes={priority ? "(max-width: 760px) 100vw, 55vw" : "(max-width: 600px) 50vw, (max-width: 1050px) 33vw, 25vw"} unoptimized={product.image.startsWith("https://") || product.image.startsWith("/api/product-images/")} />;
}

export function Stock({ value }: { value: number }) {
  if (!value) return <span className="stock stock-out">Out of stock</span>;
  return <span className={value <= 5 ? "stock stock-low" : "stock"}>{value <= 5 ? `Only ${value} left` : `${value} in stock`}</span>;
}

export function Stars({ rating, count }: { rating: number; count?: number }) {
  return <span className="stars" aria-label={`${rating.toFixed(1)} out of 5 stars${count === undefined ? "" : `, ${count} reviews`}`}>
    <Star size={15} fill="currentColor" aria-hidden /> <span>{rating.toFixed(1)}{count === undefined ? "" : ` (${count})`}</span>
  </span>;
}

export function ProductCard({ product, children }: { product: Product; children?: ReactNode }) {
  return <article className="product-card">
    <Link href={`/product/${product.slug}`} className="product-image">
      <ProductImage product={product} />
      {product.stock <= 5 && <span className="product-badge"><Stock value={product.stock} /></span>}
    </Link>
    <div className="product-copy">
      <span className="eyebrow">{product.brand} · {product.category}</span>
      <Link href={`/product/${product.slug}`} className="product-title">{product.name}</Link>
      <div className="product-meta"><strong>{money(product.price)}</strong>{Boolean(product.rating?.count) && <Stars rating={product.rating!.average} count={product.rating!.count} />}</div>
      {children}
    </div>
  </article>;
}

export function ProductGrid({ products }: { products: Product[] }) {
  return <div className="product-grid">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>;
}

