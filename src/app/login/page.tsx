import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { LoginForm } from "@/features/auth/components/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: { e?: string } }) {
  if (await getUser()) redirect("/");
  return <LoginForm error={searchParams.e} />;
}
