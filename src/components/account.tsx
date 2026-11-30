"use client";

import Link from "next/link";
import { CheckCircle2, Heart, Package, Settings, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Address, Order, Product, User } from "@/lib/contracts";
import { dateLabel, money } from "@/lib/store";
import { profileSchema } from "@/lib/validation";
import { useFormFeedback } from "./form-feedback";
import { ProfileFields, readProfile } from "./profile-fields";
import { api, message, useResource, useShop } from "./shop";
import { Alert, Breadcrumb, Empty, Loading, PageHeading, ProductCard } from "./ui";

export function SignInPrompt({ next, children }: { next: string; children: string }) {
  return <Empty action={<Link href={"/login?next=" + encodeURIComponent(next)} className="button primary">Sign in</Link>}>{children}</Empty>;
}

export function AccountView() {
  const { user, accountError, logout, setUser } = useShop();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const history = useResource<{ orders: Order[] }>(user?.role === "CUSTOMER" ? "/api/account/orders" : null);

  async function exit() {
    setError(""); setPending(true);
    try { await logout(); }
    catch (error) { setError(message(error)); }
    finally { setPending(false); }
  }

  return <div className="wrap page">
    <Breadcrumb items={[{ label: "My account" }]} />
    <PageHeading title="My account">{user && <button className="button secondary" onClick={exit} disabled={pending}>{pending ? "Signing out…" : "Sign out"}</button>}</PageHeading>
    <Alert>{error || accountError}</Alert>
    {user === undefined ? <Loading /> : !user ? <SignInPrompt next="/account">Sign in to manage your account and see your orders.</SignInPrompt>
      : <div className="account-grid">
        <ProfileEditor key={user.id} user={user} path="/api/account" onSave={setUser} />
        {user.role === "ADMIN" ? <section className="panel"><h2>Administration</h2><Link href="/admin" className="button primary"><ShieldCheck size={17} aria-hidden />Admin dashboard</Link></section> : <section className="panel">
          <div className="section-heading"><h2>Purchase history</h2><Package size={22} aria-hidden /></div>
          <Alert>{history.error}</Alert>{history.loading && <Loading />}
          {history.data && <OrderList orders={history.data.orders} />}
          <Link href="/wishlist" className="button secondary"><Heart size={17} aria-hidden />My wishlist</Link>
        </section>}
      </div>}
  </div>;
}

export function ProfileEditor({ user, path, onSave }: { user: User; path: string; onSave: (user: User) => void }) {
  const { notice } = useShop();
  const feedback = useFormFeedback();
  const { errors, error, pending } = feedback;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (feedback.busy.current) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const profile = profileSchema.safeParse(readProfile(form));
    if (!profile.success) {
      feedback.reportIssues(element, profile.error.issues, form.has("same-address"));
      return;
    }
    feedback.start();
    try {
      const result = await api<{ user: User }>(path, "PATCH", profile.data);
      onSave(result.user);
      notice("Profile saved.");
    } catch (failure) { feedback.reportFailure(element, failure, { submitted: form, emailConflict: true }); }
    finally { feedback.finish(); }
  }

  return <form className="panel form-stack" noValidate onSubmit={submit} onChange={feedback.clearFields}>
    <div className="section-heading"><h2>Personal details</h2><Settings size={20} aria-hidden /></div>
    <ProfileFields profile={user} errors={errors} />
    <Alert>{error}</Alert>
    <button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
  </form>;
}

export function OrderList({ orders, admin = false }: { orders: Order[]; admin?: boolean }) {
  if (!orders.length) return <Empty>No orders to display.</Empty>;
  return <div className="table-wrap"><table>
    <thead><tr><th scope="col">Order</th><th scope="col">Date</th>{admin && <th scope="col">Customer</th>}<th scope="col">Total</th></tr></thead>
    <tbody>{orders.map((order) => <tr key={order.id}>
      <td><Link className="text-link" href={(admin ? "/admin/sales/" : "/account/orders/") + order.id}>#{order.id.slice(-8).toUpperCase()}</Link></td>
      <td>{admin ? order.createdAt.slice(0, 10) : dateLabel(order.createdAt)}</td>{admin && <td>{order.buyerName}<small className="table-note">{order.buyerEmail}</small></td>}<td>{money(order.total)}</td>
    </tr>)}</tbody>
  </table></div>;
}

function AddressBlock({ title, address }: { title: string; address: Address }) {
  return <div><h3>{title}</h3><address>{address.name}<br />{address.line1}{address.line2 && <><br />{address.line2}</>}<br />{address.city}, {address.region} {address.postal}<br />{address.country}</address></div>;
}

export function OrderView({ id, admin = false, confirmed = false }: { id: string; admin?: boolean; confirmed?: boolean }) {
  const { user, accountError } = useShop();
  const order = useResource<{ order: Order }>(user ? `/api/${admin ? "admin/sales" : "account/orders"}/${encodeURIComponent(id)}` : null);
  const detail = order.data?.order;
  const heading = confirmed && detail ? "Order confirmed" : "Order details";
  return <div className="wrap page">
    <Breadcrumb items={[{ label: admin ? "Sales" : "My account", href: admin ? "/admin" : "/account" }, { label: heading }]} />
    <PageHeading title={heading}>{confirmed && detail && <CheckCircle2 className="confirmation-icon" aria-hidden />}</PageHeading>
    <Alert>{accountError || order.error}</Alert>
    {(user === undefined || order.loading) && <Loading />}
    {user === null && <SignInPrompt next={(admin ? "/admin/sales/" : "/account/orders/") + id}>Sign in to view this order.</SignInPrompt>}
    {detail && <div className="two-column">
      <section className="panel"><h2>Order #{detail.id.slice(-8).toUpperCase()}</h2><p className="muted">{dateLabel(detail.createdAt)} · Confirmed</p>
        <div className="table-wrap"><table className={!admin ? "customer-order-table" : undefined}>
          <thead><tr><th scope="col">Product</th><th scope="col">Price</th><th scope="col">Qty</th><th scope="col">Subtotal</th></tr></thead>
          <tbody>{detail.items.map((item) => <tr key={item.id}><td>{item.name}</td><td>{money(item.price)}</td><td>{item.quantity}</td><td>{money(item.price * item.quantity)}</td></tr>)}</tbody>
          <tfoot><tr><th scope="row" colSpan={3}>Total (CAD)</th><td><strong>{money(detail.total)}</strong></td></tr></tfoot>
        </table></div>
        <Link className="button secondary" href={admin ? "/admin" : "/catalog"}>{admin ? "Back to sales" : "Continue shopping"}</Link>
      </section>
      <aside className="panel form-stack order-contact"><div><h3>Customer</h3><p>{detail.buyerName}<br />{detail.buyerEmail}</p></div>
        <AddressBlock title="Shipping" address={detail.shipping} /><AddressBlock title="Billing" address={detail.billing} />
        <div><h3>Simulated payment</h3><p>{detail.payment.brand} ending {detail.payment.last4}</p></div>
        {detail.confirmationSentAt && <p className="muted">We sent the order confirmation to {detail.buyerEmail}.</p>}
      </aside>
    </div>}
  </div>;
}

export function WishlistView() {
  const { user, accountError, notice } = useShop();
  const { data, error, loading, reload } = useResource<{ products: Product[] }>(user?.role === "CUSTOMER" ? "/api/account/wishlist" : null);
  const [pending, setPending] = useState("");
  const [removeError, setRemoveError] = useState("");
  async function remove(id: string) {
    setPending(id); setRemoveError("");
    try {
      await api("/api/account/wishlist/" + id, "DELETE");
      notice("Removed from wishlist.");
      reload();
    } catch (error) { setRemoveError(message(error)); }
    finally { setPending(""); }
  }
  return <div className="wrap page"><Breadcrumb items={[{ label: "Wishlist" }]} /><PageHeading title="Wishlist" />
    <Alert>{accountError || error || removeError}</Alert>
    {user === undefined || loading ? <Loading /> : !user ? <SignInPrompt next="/wishlist">Sign in to see your saved gear.</SignInPrompt>
      : user.role !== "CUSTOMER" ? <Empty>Wishlist is available with a customer account.</Empty>
      : data && (data.products.length ? <div className="product-grid">{data.products.map((product) => <ProductCard key={product.id} product={product}>
        <button className="button secondary" disabled={Boolean(pending)} onClick={() => remove(product.id)}>{pending === product.id ? "Removing…" : "Remove from wishlist"}</button>
      </ProductCard>)}</div> : <Empty action={<Link className="button primary" href="/catalog">Browse products</Link>}>Your wishlist is empty.</Empty>)}
  </div>;
}

