import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { RUTA_SESION_EXPIRADA } from "@/lib/api/errores";
import { getUserFromToken } from "@/lib/auth/session";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // getUserFromToken devuelve null si no hay cookie o el token ya venció.
  const usuario = await getUserFromToken();
  if (!usuario) redirect(RUTA_SESION_EXPIRADA);

  return <AppShell usuario={usuario}>{children}</AppShell>;
}
