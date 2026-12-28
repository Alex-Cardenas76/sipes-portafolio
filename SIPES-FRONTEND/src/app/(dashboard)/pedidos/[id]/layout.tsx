import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { SipesApiError } from "@/lib/api/http";
import { getPedido } from "@/features/pedidos/api/pedidos.api";
import { PedidoTopbar } from "@/features/pedidos/components/PedidoTopbar";
import { obtenerAvanceTopbar } from "@/features/pedidos/utils/avanceTopbar";
import { getUserFromToken } from "@/lib/auth/session";
import { puedeCambiarEstadoA } from "@/lib/auth/permisos";
import { puede } from "@/lib/auth/permisos";
import { getEntrega } from "@/features/entrega/api/entrega.api";

/* La identidad del pedido es la misma en todas sus secciones, así que se
   resuelve una sola vez acá en servidor y se comparte con cada page. */
export default async function PedidoDetalleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let pedido;
  try {
    pedido = await getPedido(id);
  } catch (error) {
    if (error instanceof SipesApiError && error.status === 404) notFound();
    throw error;
  }

  const [avance, usuario] = await Promise.all([obtenerAvanceTopbar(pedido), getUserFromToken()]);
  const entrega = pedido.estado === "LISTO_PARA_ENTREGA" && puede(usuario?.rol, "entrega.ver")
    ? await getEntrega(id).catch(() => null)
    : null;
  const seguimiento = entrega
    ? entrega.modalidad === "RECOJO_EN_LOCAL" ? "Listo para recojo"
      : entrega.entregadoAgenciaEn ? "Enviado · pendiente de confirmación" : "Pendiente de despacho"
    : null;
  return (
    <>
      {pedido && <PedidoTopbar pedido={pedido} avance={avance} puedeAvanzar={!!avance && puedeCambiarEstadoA(usuario?.rol, avance.destino)} seguimiento={seguimiento} />}
      {children}
    </>
  );
}
