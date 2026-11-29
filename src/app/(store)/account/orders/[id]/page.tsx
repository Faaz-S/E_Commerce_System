import { OrderView } from "@/components/account";
export const metadata = { title: "Order details" };
export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ confirmed?: string }> }) {
  const [{ id }, { confirmed }] = await Promise.all([params, searchParams]);
  return <OrderView id={id} confirmed={confirmed === "1"} />;
}

