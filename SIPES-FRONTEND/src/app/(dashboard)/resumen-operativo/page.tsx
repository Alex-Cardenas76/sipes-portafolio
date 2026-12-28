import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { puede } from "@/lib/auth/permisos";
import { ResumenOperativo } from "@/features/dashboard/components/ResumenOperativo";
import { cargarOperativo } from "@/features/dashboard/data/cargarOperativo";

export default async function ResumenOperativoPage({ searchParams }: { searchParams: Promise<{ alcance?: string }> }) {
  const usuario = await getUserFromToken();
  // El permiso existente de consulta comercial corresponde a Administración y Recepción.
  if (!usuario || !puede(usuario.rol, "comercial.ver")) redirect("/pedidos");
  const esAdministrador = usuario.rol === "ADMINISTRADOR";
  const alcance = esAdministrador || (await searchParams).alcance === "equipo" ? "equipo" : "mios";
  const reales = await cargarOperativo(alcance === "mios" ? usuario.id : undefined);
  return <ResumenOperativo esAdministrador={esAdministrador} alcance={alcance} reales={reales} />;
}
