import { AdminCustomer } from "@/components/admin";
export const metadata = { title: "Customer details" };
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminCustomer key={id} id={id} />;
}

