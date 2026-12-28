import { redirect } from "next/navigation";
import { getSessionToken } from "@/lib/auth/session";
import { rutaInternaSegura } from "@/lib/navigation/ruta-segura";
import { LoginForm } from "@/features/auth/components/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{ volver?: string; expirada?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { volver, expirada } = await searchParams;
  const destino = rutaInternaSegura(volver);

  if (await getSessionToken()) {
    redirect(destino ?? "/pedidos");
  }

  return <LoginForm destino={destino} sesionExpirada={expirada === "1"} />;
}
