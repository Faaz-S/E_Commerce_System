import { AuthForm } from "@/components/auth";
import { localDestination } from "@/lib/store";
export const metadata = { title: "Create account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="register" next={localDestination(typeof next === "string" ? next : null)} />;
}

