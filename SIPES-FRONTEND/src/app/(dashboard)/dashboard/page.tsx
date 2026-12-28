import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { ROLES_CONFIG } from "@/lib/auth/roles";
import { TrabajoPorRol } from "@/features/dashboard/components/TrabajoPorRol";
import { cargarTrabajo } from "@/features/dashboard/data/cargarTrabajo";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const usuario = await getUserFromToken();
  if (!usuario) redirect("/login");
  const { rol } = usuario;
  if (rol === "ADMINISTRADOR" || rol === "RECEPCIONISTA") redirect("/resumen-operativo");

  const datos = await cargarTrabajo({ ...usuario, rol });
  const tablero = rol === "DESPACHO" ? { href: "/despacho", etiqueta: "Ir a Entregas" }
    : rol === "OPERARIO_PRODUCCION" ? { href: "/produccion", etiqueta: "Ir a Producción" }
      : undefined;
  return <TrabajoPorRol datos={datos} rol={ROLES_CONFIG[rol].label} tablero={tablero} />;
}
