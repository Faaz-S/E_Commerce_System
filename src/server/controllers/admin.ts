import { endpoint, input, json, query } from "../http";
import { StoreError } from "../errors";
import { idSchema, productEditSchema, productSchema, profileSchema, salesSchema } from "@/lib/validation";
import * as catalog from "../repositories/catalog";
import * as accounts from "../repositories/accounts";
import * as orders from "../repositories/orders";
import { requireUser } from "../services/identity";
import { productSlug, salesCsv, salesRange, summarizeSales } from "../services/admin";
import { readProductUpload } from "./product-images";

export const inventory = endpoint(async (request) => {
  await requireUser(request, "ADMIN");
  return json(await catalog.inventory());
});

export const createProduct = endpoint(async (request) => {
  await requireUser(request, "ADMIN");
  const upload = await readProductUpload(request);
  if (upload) {
    const data = productSchema.omit({ image: true }).parse(upload.payload);
    return json({ product: await catalog.createProduct(data, productSlug(data.name), upload.photo) }, 201);
  }
  const { image, ...data } = await input(request, productSchema);
  return json({ product: await catalog.createProduct(data, productSlug(data.name), image) }, 201);
});

export const editProduct = endpoint(async (request, { params }) => {
  await requireUser(request, "ADMIN");
  const id = idSchema.parse((await params).id);
  const upload = await readProductUpload(request);
  const { expectedStock, ...data } = upload
    ? productEditSchema.omit({ image: true }).parse(upload.payload)
    : await input(request, productEditSchema);
  return json({ product: await catalog.updateProduct(id, data, expectedStock, upload?.photo) });
});

export const deleteProduct = endpoint(async (request, { params }) => {
  await requireUser(request, "ADMIN");
  await catalog.updateProduct(idSchema.parse((await params).id), { active: false });
  return json({ ok: true });
});

export const customers = endpoint(async (request) => {
  await requireUser(request, "ADMIN");
  return json({ customers: await accounts.listCustomers() });
});

export const customer = endpoint(async (request, { params }) => {
  await requireUser(request, "ADMIN");
  const id = idSchema.parse((await params).id);
  const user = await accounts.getCustomer(id);
  if (!user) throw new StoreError(404, "Customer not found.");
  return json({ user, orders: await orders.customerOrders(id) });
});

export const customerEdit = endpoint(async (request, { params }) => {
  await requireUser(request, "ADMIN");
  const id = idSchema.parse((await params).id);
  return json({ user: await accounts.updateAccount(id, await input(request, profileSchema), true) });
});

export const sales = endpoint(async (request) => {
  await requireUser(request, "ADMIN");
  const filters = salesSchema.parse(query(request));
  const results = await orders.filterOrders({ ...filters, ...salesRange(filters) });
  return json({ orders: results, summary: summarizeSales(results) });
});

export const exportSales = endpoint(async (request) => {
  await requireUser(request, "ADMIN");
  const filters = salesSchema.parse(query(request));
  const results = await orders.filterOrders({ ...filters, ...salesRange(filters) });
  return new Response(salesCsv(results), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="signal-sales.csv"', "cache-control": "no-store" },
  });
});

export const salesOrder = endpoint(async (request, { params }) => {
  await requireUser(request, "ADMIN");
  const order = await orders.getOrder(idSchema.parse((await params).id));
  if (!order) throw new StoreError(404, "Order not found.");
  return json({ order });
});

