import { OrderView } from "@/components/account";
export const metadata = { title: "Sale details" };
export default async function Sale({ params }: { params: Promise<{ id: string }> }) {
  return <OrderView id={(await params).id} admin />;
}

