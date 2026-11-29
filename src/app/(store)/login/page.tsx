import { AuthForm } from "@/components/auth";
import { localDestination } from "@/lib/store";
export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="login" next={localDestination(typeof next === "string" ? next : null)} />;
}

