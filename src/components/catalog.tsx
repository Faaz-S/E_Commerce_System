"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Search, ShoppingBag } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Product, Review } from "@/lib/contracts";
import { categories, dateLabel, MAX_QUANTITY, money } from "@/lib/store";
import { cartQuantitySchema, catalogSchema, reviewSchema } from "@/lib/validation";
import { fieldErrorProps, useFormFeedback } from "./form-feedback";
import { api, ApiError, message, useResource, useShop } from "./shop";
import { Alert, Breadcrumb, Empty, FieldError, FormField, Loading, PageHeading, ProductGrid, ProductImage, Stars, Stock } from "./ui";

type Filters = { q?: string; category?: string; brand?: string; sort?: string };

function searchQuery(filters: Filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return query.toString();
}

export function Featured() {
  const { data, error, loading, reload } = useResource<{ products: Product[] }>("/api/products/featured");
  if (loading) return <Loading />;
  if (error) return <><Alert>{error}</Alert><button className="button secondary" onClick={reload}>Retry</button></>;
  return data?.products.length ? <ProductGrid products={data.products} /> : <Empty>Featured products will appear here.</Empty>;
}

export function Catalog({ filters }: { filters: Filters }) {
  const router = useRouter();
  const url = searchQuery(filters);
  const { data, error, loading, reload } = useResource<{ products: Product[]; brands: string[] }>("/api/products?" + url);
  const feedback = useFormFeedback();
  const { errors } = feedback;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const entries = Object.fromEntries([...new FormData(form)].filter(([, value]) => value !== ""));
    const result = catalogSchema.safeParse(entries);
    if (!result.success) {
      feedback.reportIssues(form, result.error.issues);
      return;
    }
    feedback.report(form, []);
    const next = searchQuery(result.data);
    if (next !== url) router.push("/catalog?" + next);
    else if (error) reload();
  }

  return <div className="wrap page">
    <Breadcrumb items={[{ label: "Shop" }]} />
    <PageHeading title={filters.category || "Shop all gear"} />
    <nav className="catalog-chips" aria-label="Categories">
      <Link className={!filters.category ? "chip selected" : "chip"} aria-current={!filters.category ? "page" : undefined} href={"/catalog?" + searchQuery({ ...filters, category: "" })}>All gear</Link>
      {categories.map((category) => <Link key={category} className={filters.category === category ? "chip selected" : "chip"} aria-current={filters.category === category ? "page" : undefined} href={"/catalog?" + searchQuery({ ...filters, category })}>{category}</Link>)}
    </nav>
    <form key={url} noValidate onSubmit={search} onChange={feedback.clearFields} className="filters">
      <input name="category" type="hidden" value={filters.category || ""} />
      <FormField className="filter-search" name="q" label="Search products" errors={errors}><span><Search size={17} aria-hidden /><input name="q" defaultValue={filters.q} placeholder="Product, brand, keyword" maxLength={100} {...fieldErrorProps("q", errors)} /></span></FormField>
      <FormField name="brand" label="Brand" errors={errors}><select name="brand" defaultValue={filters.brand ?? ""} {...fieldErrorProps("brand", errors)}>
        <option value="">All brands</option>
        {filters.brand && !data?.brands.includes(filters.brand) && <option value={filters.brand}>{filters.brand}</option>}
        {data?.brands.map((brand) => <option key={brand}>{brand}</option>)}
      </select></FormField>
      <FormField name="sort" label="Sort by" errors={errors}><select name="sort" defaultValue={filters.sort ?? "featured"} {...fieldErrorProps("sort", errors)}>
        <option value="featured">Featured</option><option value="price-asc">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="name">Name, A to Z</option>
      </select></FormField>
      <button type="submit" className="button primary">Apply filters</button>
      {url && <Link href="/catalog" className="text-link">Clear</Link>}
    </form>
    <Alert>{feedback.error || error}</Alert>
    {error && <button type="button" className="button secondary catalog-retry" onClick={reload}>Retry loading products</button>}
    {loading && <Loading />}
    {data && <><p className="result-count" aria-live="polite">{data.products.length} {data.products.length === 1 ? "product" : "products"}</p>
      {data.products.length ? <ProductGrid products={data.products} /> : <Empty action={<Link href="/catalog" className="button secondary">Clear filters</Link>}>No products match your search.</Empty>}</>}
  </div>;
}

type Details = { product: Product; related: Product[]; reviews: Review[] };

export function ProductDetail({ slug }: { slug: string }) {
  const detail = useResource<Details>("/api/products/" + encodeURIComponent(slug));
  if (detail.loading) return <div className="wrap page"><Loading /></div>;
  if (!detail.data) return <div className="wrap page"><PageHeading title="Product unavailable" /><Alert>{detail.error}</Alert><Link className="button secondary" href="/catalog">Back to catalogue</Link></div>;
  return <ProductContent {...detail.data} onReview={detail.reload} />;
}

function ProductContent({ product, related, reviews, onReview }: Details & { onReview: () => void }) {
  const { add, cartBusy, cartReady, cart, user, notice } = useShop();
  const [quantity, setQuantity] = useState("1");
  const feedback = useFormFeedback();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const wishlist = useResource<{ products: Product[] }>(user?.role === "CUSTOMER" ? "/api/account/wishlist" : null);
  const saved = wishlist.data?.products.some((item) => item.id === product.id) ?? false;
  const ownReview = reviews.find(({ userId }) => userId === user?.id);
  const productPath = "/product/" + product.slug;
  const signIn = "/login?next=" + encodeURIComponent(productPath);
  const inCart = cart.items.find(({ product: item }) => item.id === product.id)?.quantity ?? 0;
  const available = Math.max(0, Math.min(product.stock, MAX_QUANTITY) - inCart);

  async function addToBag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cartReady || cartBusy || feedback.busy.current || available === 0) return;
    const form = event.currentTarget;
    const value = Number(quantity);
    const parsed = cartQuantitySchema.safeParse({ quantity: value });
    if (!parsed.success || value > available) {
      feedback.report(form, [{ path: ["quantity"], message: `Enter a whole number from 1 to ${available}.` }]);
      return;
    }
    feedback.start();
    try { await add(product, parsed.data.quantity); setQuantity("1"); }
    catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) feedback.report(form, [{ path: ["quantity"], message: failure.message }]);
      else feedback.reportFailure(form, failure);
    } finally { feedback.finish(); }
  }

  async function toggleWishlist() {
    setSaving(true); setError("");
    try {
      await api("/api/account/wishlist/" + product.id, saved ? "DELETE" : "PUT");
      wishlist.reload();
      notice(saved ? "Removed from wishlist." : "Saved to wishlist.");
    } catch (error) { setError(message(error)); }
    finally { setSaving(false); }
  }

  return <div className="wrap page">
    <Breadcrumb items={[{ label: "Shop", href: "/catalog" }, { label: product.category, href: "/catalog?category=" + encodeURIComponent(product.category) }, { label: product.name }]} />
    <section className="detail-grid">
      <div className="detail-image"><ProductImage product={product} priority /></div>
      <div className="detail-copy">
        <span className="eyebrow">{product.brand} · {product.category}</span>
        <h1>{product.name}</h1>
        <div className="review-inline">{reviews.length > 0 && <a href="#reviews"><Stars rating={product.rating?.average ?? 0} count={reviews.length} /></a>}<span>{product.quality}</span></div>
        <div className="detail-price">{money(product.price)} <span>CAD</span></div>
        <p>{product.description}</p>
        <div className="detail-stock"><Stock value={product.stock} />{product.stock > 0 && <span>{product.stock} units available{inCart > 0 ? ` · ${inCart} in bag` : ""}</span>}</div>
        <form className="actions" noValidate onSubmit={addToBag} onChange={feedback.clearFields}>
          <label className="sr-only" htmlFor="quantity">Quantity</label>
          <input id="quantity" name="quantity" className="quantity-field" type="number" min={1} max={Math.max(1, available)} value={quantity} onChange={(e) => setQuantity(e.target.value)} required disabled={available === 0} {...fieldErrorProps("quantity", feedback.errors)} />
          <button type="submit" className="button primary" disabled={!cartReady || cartBusy || feedback.pending || available === 0}><ShoppingBag size={17} aria-hidden />Add to bag</button>
          {user?.role === "CUSTOMER"
            ? <button type="button" className="button secondary" onClick={toggleWishlist} aria-pressed={saved} disabled={saving || wishlist.loading || Boolean(wishlist.error)}><Heart size={17} fill={saved ? "currentColor" : "none"} aria-hidden />{saved ? "Saved" : "Save"}</button>
            : !user && <Link href={signIn} className="button secondary"><Heart size={17} aria-hidden />Save</Link>}
          {feedback.errors.quantity && <div className="quantity-feedback"><FieldError name="quantity" errors={feedback.errors} /></div>}
        </form>
        <Alert>{feedback.error || error || wishlist.error}</Alert>
        {inCart > 0 && <Link href="/cart" className="text-link">View shopping bag</Link>}
      </div>
    </section>
    <section id="reviews" className="reviews-section">
      <div className="section-heading"><h2>Customer reviews</h2>{reviews.length > 0 && <Stars rating={product.rating?.average ?? 0} count={reviews.length} />}</div>
      <div className="review-grid"><div>
        {reviews.length ? reviews.map((review) => <article key={review.userId} className="panel review">
          <div className="section-heading"><strong>{review.name}</strong><Stars rating={review.stars} /></div>
          <p>{review.comment}</p><small>{dateLabel(review.createdAt)}</small>
        </article>) : <Empty>Be the first to review this product.</Empty>}
      </div>
      {user?.role === "CUSTOMER" ? <ReviewForm slug={product.slug} review={ownReview} onSave={onReview} />
        : !user && <div className="panel"><Link className="text-link" href={signIn}>Sign in to write a review</Link></div>}</div>
    </section>
    {related.length > 0 && <section className="related"><div className="section-heading"><h2>More in {product.category}</h2></div><ProductGrid products={related} /></section>}
  </div>;
}

function ReviewForm({ slug, review, onSave }: { slug: string; review?: Review; onSave: () => void }) {
  const feedback = useFormFeedback();
  const { errors, error, pending } = feedback;
  const { notice } = useShop();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (feedback.busy.current) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const result = reviewSchema.safeParse({ stars: Number(form.get("stars")), comment: form.get("comment") });
    if (!result.success) {
      feedback.reportIssues(element, result.error.issues);
      return;
    }
    feedback.start();
    try {
      await api(`/api/products/${encodeURIComponent(slug)}/review`, "PUT", result.data);
      notice("Review saved.");
      onSave();
    } catch (failure) { feedback.reportFailure(element, failure, { submitted: form }); }
    finally { feedback.finish(); }
  }
  return <form className="panel form-stack" noValidate onSubmit={submit} onChange={feedback.clearFields}><h3>{review ? "Edit your review" : "Write a review"}</h3>
    <FormField name="stars" label="Rating" errors={errors}><select name="stars" defaultValue={review?.stars ?? 5} {...fieldErrorProps("stars", errors)}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} {value === 1 ? "star" : "stars"}</option>)}</select></FormField>
    <FormField name="comment" label="Review" errors={errors}><textarea name="comment" required maxLength={1000} rows={3} defaultValue={review?.comment} {...fieldErrorProps("comment", errors)} /></FormField>
    <Alert>{error}</Alert><button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save review"}</button>
  </form>;
}

