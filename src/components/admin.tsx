"use client";

import Link from "next/link";
import { BarChart3, CreditCard, Download, Package, Printer, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Order, Product, SalesSummary, User } from "@/lib/contracts";
import { categories, dateLabel, money } from "@/lib/store";
import { OrderList, ProfileEditor } from "./account";
import { api, message, useResource, useShop } from "./shop";
import { Alert, Breadcrumb, Empty, Loading, PageHeading, Stock } from "./ui";

export function AdminNav() {
  return <nav className="admin-nav" aria-label="Administrator tools"><div className="wrap">
    <Link href="/admin"><BarChart3 size={17} aria-hidden /> Sales</Link>
    <Link href="/admin/products"><Package size={17} aria-hidden /> Inventory</Link>
    <Link href="/admin/customers"><Users size={17} aria-hidden /> Customers</Link>
    <Link href="/admin/payments"><CreditCard size={17} aria-hidden /> Payment reviews</Link>
  </div></nav>;
}

export function AdminSales() {
  const [filters, setFilters] = useState("");
  const { data, error, loading } = useResource<{ orders: Order[]; summary: SalesSummary }>("/api/admin/sales?" + filters);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    setFilters(params.toString());
  }
  const applied = new URLSearchParams(filters);
  return <div className="wrap page admin-page sales-report">
    <Breadcrumb items={[{ label: "Admin" }, { label: "Sales" }]} />
    <PageHeading title="Sales dashboard">{data && <div className="actions no-print">
      <a className="button secondary" href={"/api/admin/sales/export?" + filters}><Download size={17} aria-hidden /> Export CSV</a>
      <button className="button secondary" onClick={() => window.print()}><Printer size={17} aria-hidden /> Print or save PDF</button>
    </div>}</PageHeading>
    <p className="print-only">Signal Supply · {applied.get("customer") || "All customers"} · {applied.get("product") || "All products"} · {applied.get("from") || "Earliest"} to {applied.get("to") || "latest"} (UTC)</p>
    <form key={filters} className="filters sales-filters" onSubmit={apply}>
      <label>Customer<input name="customer" placeholder="Name or email" maxLength={254} defaultValue={new URLSearchParams(filters).get("customer") ?? ""} /></label>
      <label>Product<input name="product" placeholder="Product name" maxLength={120} defaultValue={new URLSearchParams(filters).get("product") ?? ""} /></label>
      <label>From (UTC)<input type="date" name="from" defaultValue={new URLSearchParams(filters).get("from") ?? ""} /></label>
      <label>To (UTC)<input type="date" name="to" defaultValue={new URLSearchParams(filters).get("to") ?? ""} /></label>
      <button className="button primary">Filter sales</button>
      {filters && <button type="button" className="text-link" onClick={() => setFilters("")}>Clear</button>}
    </form>
    <Alert>{error}</Alert>{loading && <Loading />}
    {data && <>
      <div className="metrics">
        <div className="panel"><span>Revenue</span><strong>{money(data.summary.revenue)}</strong></div>
        <div className="panel"><span>Orders</span><strong>{data.summary.count}</strong></div>
        <div className="panel"><span>Units sold</span><strong>{data.summary.units}</strong></div>
      </div>
      <div className="panel sales-chart"><h2>Daily revenue (UTC)</h2>
        {data.summary.days.length ? <RevenueChart days={data.summary.days} /> : <Empty>No sales in this view.</Empty>}
      </div>
      <section className="panel"><h2>Sales history</h2><OrderList orders={data.orders} admin /></section>
    </>}
  </div>;
}

function RevenueChart({ days }: { days: SalesSummary["days"] }) {
  const recent = days.slice(-14);
  const max = Math.max(...recent.map(({ sales }) => sales));
  return <><p className="muted">{days.length > 14 ? "Most recent 14 days with sales" : "Days with sales"}</p><ul className="chart-list">
    {recent.map(({ date, sales }) => <li key={date}><time dateTime={date}>{date}</time><span className="chart-track" aria-hidden><span style={{ width: (sales / max) * 100 + "%" }} /></span><strong>{money(sales)}</strong></li>)}
  </ul></>;
}

type Inventory = { products: Product[]; movements: { id: string; product: { name: string }; delta: number; reason: string; createdAt: string }[] };
export function AdminInventory() {
  const { data, error, loading, reload } = useResource<Inventory>("/api/admin/products");
  const { notice } = useShop();
  const [selected, setSelected] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [removing, setRemoving] = useState("");
  const editing = data?.products.find((product) => product.id === selected);
  async function remove(product: Product) {
    if (!window.confirm(`Remove ${product.name} from the catalogue?`)) return;
    setRemoveError(""); setRemoving(product.id);
    try {
      await api("/api/admin/products/" + product.id, "DELETE");
      if (selected === product.id) setSelected(null);
      notice("Product removed.");
      reload();
    } catch (error) { setRemoveError(message(error)); }
    finally { setRemoving(""); }
  }

  return <div className="wrap page admin-page">
    <Breadcrumb items={[{ label: "Admin", href: "/admin" }, { label: "Inventory" }]} />
    <PageHeading title="Inventory"><button className="button primary" onClick={() => setSelected("new")}>Add product</button></PageHeading>
    <Alert>{error || removeError}</Alert>{loading && <Loading />}
    {(selected === "new" || editing) && <ProductEditor key={selected} product={editing} onCancel={() => setSelected(null)} onSave={() => { setSelected(null); reload(); }} />}
    {data && <>
      <section className="panel"><h2>Products</h2>
        {!data.products.length ? <Empty>No products in inventory.</Empty> : <div className="table-wrap"><table>
          <thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">Actions</th></tr></thead>
          <tbody>{data.products.map((product) => <tr key={product.id}><td><Link className="text-link" href={"/product/" + product.slug}>{product.name}</Link><small className="table-note">{product.brand}</small></td>
            <td>{product.category}</td><td>{money(product.price)}</td><td><Stock value={product.stock} /></td><td><div className="actions table-actions">
              <button className="button secondary" onClick={() => setSelected(product.id)}>Edit</button>
              <button className="button danger" disabled={Boolean(removing)} onClick={() => remove(product)}>{removing === product.id ? "Removing…" : "Remove"}</button>
            </div></td></tr>)}</tbody>
        </table></div>}
      </section>
      <section className="panel"><h2>Recent inventory history</h2>
        {!data.movements.length ? <Empty>No inventory changes recorded.</Empty> : <div className="table-wrap"><table>
          <thead><tr><th scope="col">Date</th><th scope="col">Product</th><th scope="col">Units changed</th><th scope="col">Reason</th></tr></thead>
          <tbody>{data.movements.map((movement) => <tr key={movement.id}><td>{dateLabel(movement.createdAt)}</td><td>{movement.product.name}</td>
            <td>{movement.delta > 0 ? "+" : ""}{movement.delta}</td><td>{movement.reason}</td></tr>)}</tbody>
        </table></div>}
      </section>
    </>}
  </div>;
}

function ProductEditor({ product, onSave, onCancel }: { product?: Product; onSave: () => void; onCancel: () => void }) {
  const { notice } = useShop();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const uploaded = product?.image.startsWith("/api/product-images/");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const stock = Number(form.get("stock"));
    const image = String(form.get("image") ?? "").trim();
    const photo = form.get("photo");
    const fields = {
      name: form.get("name"), brand: form.get("brand"), category: form.get("category"),
      price: Math.round(Number(form.get("price")) * 100), description: form.get("description"),
      quality: form.get("quality"), featured: form.has("featured"),
      ...(product ? (stock === product.stock ? {} : { stock, expectedStock: product.stock }) : { stock }),
    };
    let payload: FormData | typeof fields & { image?: string };
    if (photo instanceof File && photo.size) {
      payload = new FormData();
      payload.set("product", JSON.stringify(fields));
      payload.set("photo", photo);
    } else {
      payload = { ...fields, ...(!uploaded || image ? { image } : {}) };
    }
    setPending(true); setError("");
    try {
      await api("/api/admin/products" + (product ? "/" + product.id : ""), product ? "PATCH" : "POST", payload);
      notice(product ? "Product updated." : "Product added.");
      onSave();
    } catch (error) { setError(message(error)); }
    finally { setPending(false); }
  }
  return <form className="panel form-stack" onSubmit={submit}>
    <h2>{product ? `Edit ${product.name}` : "Add product"}</h2>
    <div className="field-grid">
      <label>Product name<input name="name" defaultValue={product?.name} maxLength={120} required /></label>
      <label>Brand<input name="brand" defaultValue={product?.brand} maxLength={60} required /></label>
      <label>Category<select name="category" defaultValue={product?.category ?? categories[0]}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
      <label>Condition<input name="quality" defaultValue={product?.quality ?? "New"} maxLength={60} required /></label>
      <label>Price (CAD)<input name="price" type="number" min="0.01" max="100000" step="0.01" required defaultValue={product ? (product.price / 100).toFixed(2) : ""} /></label>
      <label>Stock quantity<input name="stock" type="number" min="0" max="100000" step="1" required defaultValue={product?.stock ?? 0} /></label>
      <div className="wide">
        <label>Upload product image<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="upload-image-hint" /></label>
        <small className="muted" id="upload-image-hint">JPEG, PNG, or WebP up to 1 MB. A selected file takes precedence over the image URL.</small>
      </div>
      <div className="wide">
        <label>Image URL<input name="image" maxLength={500} defaultValue={uploaded ? "" : product?.image} placeholder="https://… or /images/laptop.jpg" aria-describedby={uploaded ? "image-url-hint" : undefined} /></label>
        {uploaded && <small className="muted" id="image-url-hint">Leave this blank and skip uploading to keep the current photo.</small>}
      </div>
      <label className="wide">Description<textarea name="description" rows={4} required maxLength={2000} defaultValue={product?.description} /></label>
    </div>
    <label className="check"><input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} /> Prioritize in featured picks</label>
    <Alert>{error}</Alert>
    <div className="actions"><button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save product"}</button><button type="button" className="button secondary" onClick={onCancel} disabled={pending}>Cancel</button></div>
  </form>;
}

type Customer = Pick<User, "id" | "name" | "email" | "phone" | "createdAt"> & { _count: { orders: number } };
export function AdminCustomers() {
  const { data, error, loading } = useResource<{ customers: Customer[] }>("/api/admin/customers");
  return <div className="wrap page admin-page">
    <Breadcrumb items={[{ label: "Admin", href: "/admin" }, { label: "Customers" }]} /><PageHeading title="Customers" />
    <Alert>{error}</Alert>{loading && <Loading />}
    {data && (data.customers.length ? <div className="panel table-wrap"><table>
      <thead><tr><th scope="col">Customer</th><th scope="col">Phone</th><th scope="col">Joined</th><th scope="col">Orders</th></tr></thead>
      <tbody>{data.customers.map((customer) => <tr key={customer.id}><td><Link className="text-link" href={"/admin/customers/" + customer.id}>{customer.name}</Link><small className="table-note">{customer.email}</small></td>
        <td>{customer.phone || "—"}</td><td>{dateLabel(customer.createdAt)}</td><td>{customer._count.orders}</td></tr>)}</tbody>
    </table></div> : <Empty>No customers have registered.</Empty>)}
  </div>;
}

export function AdminCustomer({ id }: { id: string }) {
  const path = "/api/admin/customers/" + encodeURIComponent(id);
  const { data, error, loading } = useResource<{ user: User; orders: Order[] }>(path);
  const [updated, setUpdated] = useState<User>();
  const user = updated ?? data?.user;
  return <div className="wrap page admin-page">
    <Breadcrumb items={[{ label: "Admin", href: "/admin" }, { label: "Customers", href: "/admin/customers" }, { label: user?.name ?? "Customer" }]} />
    <PageHeading title={user?.name ?? "Customer details"} />
    <Alert>{error}</Alert>{loading && <Loading />}
    {user && data && <div className="account-grid">
      <ProfileEditor user={user} path={path} onSave={setUpdated} />
      <section className="panel"><h2>Purchase history</h2><OrderList orders={data.orders} admin /></section>
    </div>}
  </div>;
}

