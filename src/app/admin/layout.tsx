import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AdminNav } from "@/components/admin";
import { Empty, PageHeading } from "@/components/ui";
import { sessionCookie, sessionUser } from "@/server/services/identity";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await sessionUser((await cookies()).get(sessionCookie)?.value);
  if (!user) redirect("/login?next=%2Fadmin");
  if (user.role !== "ADMIN") return <div className="wrap page">
    <PageHeading title="Administrator access required" />
    <Empty action={<Link className="button primary" href="/account">My account</Link>}>This area is available to store administrators.</Empty>
  </div>;
  return <><AdminNav />{children}</>;
}

