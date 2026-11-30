"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { Cart, Product, User } from "@/lib/contracts";
import { MAX_QUANTITY, money } from "@/lib/store";
import { CardSelect, AddressFields, readAddress } from "./profile-fields";
import { api, ApiError, message, useShop } from "./shop";
import { Alert, Breadcrumb, Empty, Loading, PageHeading, ProductImage } from "./ui";

function Summary({ cart, children }: { cart: Cart; children?: React.ReactNode }) {
  return <aside className="panel summary">
    <h2>Order summary</h2>
    {cart.items.map(({ product, quantity }) => <div className="summary-line" key={product.id}><span>{product.name} × {quantity}</span><span>{money(product.price * quantity)}</span></div>)}
    <div className="summary-line total"><strong>Total (CAD)</strong><strong aria-live="polite">{money(cart.total)}</strong></div>
    {children}
  </aside>;
}

const unavailable = (cart: Cart) => cart.items.some(({ product, quantity }) => !product.active || quantity > product.stock);

export function CartView() {
  const { cart, cartReady, cartError, cartBusy, change } = useShop();
  const [error, setError] = useState("");
  async function update(product: Product, quantity: number) {
    setError("");
    try { await change(product, quantity); }
    catch (error) { setError(message(error)); }
  }
  return <div className="wrap page">
    <Breadcrumb items={[{ label: "Shopping bag" }]} /><PageHeading title="Shopping bag"><ShoppingBag aria-hidden size={26} /></PageHeading>
    <Alert>{error || cartError}</Alert>
    {!cartReady ? <Loading /> : !cart.items.length ? <Empty action={<Link className="button primary" href="/catalog">Shop all gear</Link>}>Your shopping bag is empty.</Empty> :
      <div className="two-column"><div className="panel cart-lines">
        {cart.items.map(({ product, quantity }) => <article className="cart-line" key={product.id}>
          <Link className="cart-image" href={`/product/${product.slug}`}><ProductImage product={product} /></Link>
          <div className="cart-product"><Link href={`/product/${product.slug}`}><strong>{product.name}</strong></Link><small>{money(product.price)} each</small>
            {(!product.active || quantity > product.stock) && <small className="error-text">{product.active ? `Only ${product.stock} available` : "No longer available"}</small>}
            <div className="stepper" aria-label={`Quantity for ${product.name}`}>
              <button type="button" aria-label={`Decrease quantity of ${product.name}`} disabled={cartBusy || !product.active || quantity <= 1} onClick={() => update(product, quantity - 1)}><Minus size={15} aria-hidden /></button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" aria-label={`Increase quantity of ${product.name}`} disabled={cartBusy || quantity >= Math.min(product.stock, MAX_QUANTITY)} onClick={() => update(product, quantity + 1)}><Plus size={15} aria-hidden /></button>
            </div>
          </div>
          <div className="cart-price"><strong>{money(product.price * quantity)}</strong>
            <button type="button" className="icon-link" aria-label={`Remove ${product.name}`} disabled={cartBusy} onClick={() => update(product, 0)}><Trash2 size={17} aria-hidden /></button>
          </div>
        </article>)}
        <Link href="/catalog" className="text-link">Continue shopping</Link>
      </div>
      <Summary cart={cart}>
        {unavailable(cart) && <Alert>Update unavailable quantities before checkout.</Alert>}
        {unavailable(cart) || cartBusy ? <button disabled className="button primary">Checkout</button> : <Link href="/checkout" className="button primary">Checkout</Link>}
      </Summary>
      </div>}
  </div>;
}

export function CheckoutView() {
  const { user, cart, cartReady, cartError, accountError } = useShop();
  return <div className="wrap page">
    <Breadcrumb items={[{ label: "Shopping bag", href: "/cart" }, { label: "Checkout" }]} /><PageHeading title="Checkout" />
    <Alert>{accountError || cartError}</Alert>
    {user === undefined || !cartReady ? <Loading /> : !cart.items.length ? <Empty action={<Link href="/catalog" className="button primary">Shop all gear</Link>}>Your shopping bag is empty.</Empty> : !user ? (
      <div className="two-column"><section className="panel"><h2>Sign in to check out</h2><p>Your items will stay in your bag while you sign in or create an account.</p>
        <div className="actions"><Link className="button primary" href="/login?next=%2Fcheckout">Sign in</Link><Link className="button secondary" href="/register?next=%2Fcheckout">Create an account</Link></div></section><Summary cart={cart} /></div>
    ) : user.role !== "CUSTOMER" ? <Empty action={<Link href="/account" className="button secondary">My account</Link>}>Sign in with a customer account to place an order.</Empty>
      : <CheckoutForm user={user} />}
  </div>;
}

function CheckoutForm({ user }: { user: User }) {
  const router = useRouter();
  const { cart, reloadCart } = useShop();
  const [same, setSame] = useState(!user.billing || Boolean(user.shipping && JSON.stringify(user.shipping) === JSON.stringify(user.billing)));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState("auto");
  const requestId = useRef<string | undefined>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const shipping = readAddress(form, "shipping");
    requestId.current ??= crypto.randomUUID();
    setError(""); setPending(true);
    try {
      const { id } = await api<{ id: string }>("/api/checkout", "POST", {
        requestId: requestId.current, expectedTotal: cart.total, shipping, billing: same ? shipping : readAddress(form, "billing"),
        payment: form.get("payment"), outcome, allowAdminReview: form.has("allow-admin-review"),
      });
      await reloadCart();
      router.push("/account/orders/" + id + "?confirmed=1");
    } catch (error) {
      setError(message(error));
      if (error instanceof ApiError && error.status === 409) await reloadCart();
      setPending(false);
    }
  }

  return <form className="two-column" onSubmit={submit}>
    <div className="panel form-stack">
      <AddressFields label="Shipping address" prefix="shipping" address={user.shipping} />
      <label className="check"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Use the shipping address for billing</label>
      {!same && <AddressFields label="Billing address" prefix="billing" address={user.billing} />}
      <p className="muted">Address changes here apply to this order. Manage your saved addresses in <Link className="text-link" href="/account">My account</Link>.</p>
      <fieldset className="address-fields"><legend>Simulated payment</legend>
        <p>Use a preset demo card. The payment service declines every third payment request. You can also force a result for testing.</p>
        <div className="field-grid"><CardSelect value={user.payment} required /><label>Test result<select value={outcome} onChange={(event) => setOutcome(event.target.value)}><option value="auto">Payment service decides</option><option value="approve">Approve payment</option><option value="decline">Decline payment</option></select></label></div>
        {outcome !== "approve" && <label className="check payment-review-consent"><input type="checkbox" name="allow-admin-review" /> If the payment is declined, let an administrator approve and complete this simulated order within 30 minutes.</label>}
      </fieldset>
    </div>
    <Summary cart={cart}>
      <Alert>{error || (unavailable(cart) && "Update unavailable quantities in your shopping bag.")}</Alert>
      <button className="button primary" disabled={pending || unavailable(cart)}>{pending ? "Confirming…" : "Confirm order"}</button>
      <Link className="text-link" href="/cart">Return to shopping bag</Link>
    </Summary>
  </form>;
}

