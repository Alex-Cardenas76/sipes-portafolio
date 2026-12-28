import { redirect } from "next/navigation";
import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";
import { getPedidos } from "@/features/pedidos/api/pedidos.api";
import { getPreparaciones } from "@/features/preparacion/api/preparacion.api";
import { getProduccion, getResumenProduccion } from "@/features/produccion/api/produccion.api";
import { TableroProduccion } from "@/features/produccion/components/TableroProduccion";

export const dynamic = "force-dynamic";

export default async function PaginaTableroProduccion() {
  const usuario = await getUserFromToken();
  if (!usuario || !["ADMINISTRADOR", "OPERARIO_PRODUCCION"].includes(usuario.rol)) redirect("/pedidos");

  const [cola, produccion, listos, entregados] = await Promise.all([
    loadData(() => getPedidos({ estado: "COLA_PRODUCCION" })),
    loadData(() => getPedidos({ estado: "EN_PRODUCCION" })),
    loadData(() => getPedidos({ estado: "LISTO_PARA_ENTREGA" })),
    loadData(() => getPedidos({ estado: "ENTREGADO" })),
  ]);
  const pedidos = [...(cola.data ?? []), ...(produccion.data ?? []), ...(listos.data ?? []), ...(entregados.data ?? [])];
  const trabajos = await Promise.all(pedidos.map(async (pedido) => {
    const terminado = pedido.estado === "LISTO_PARA_ENTREGA" || pedido.estado === "ENTREGADO";
    const [resumen, preparaciones, control] = await Promise.all([
      loadData(() => getResumenProduccion(pedido.id)),
      terminado ? Promise.resolve({ data: null, error: null }) : loadData(() => getPreparaciones(pedido.id)),
      terminado ? loadData(() => getProduccion(pedido.id)) : Promise.resolve({ data: null, error: null }),
    ]);
    return {
      pedido,
      resumen: resumen.data,
      preparacion: preparaciones.data?.find((item) => item.estado === "APROBADA") ?? null,
      control: control.data?.control ?? null,
      controlError: control.error,
      error: resumen.error || preparaciones.error || control.error,
    };
  }));

  return <TableroProduccion trabajos={trabajos} puedeOperar={usuario.rol === "OPERARIO_PRODUCCION"} errorCola={cola.error} errorProduccion={produccion.error} errorTerminados={listos.error || entregados.error} />;
}
