import { notFound } from "next/navigation";
import { getPedido } from "@/features/pedidos/api/pedidos.api";
import { getEntrega, getEntregaRegalo } from "@/features/entrega/api/entrega.api";
import { EntregaView } from "@/features/entrega/components/EntregaView";
import { getUserFromToken } from "@/lib/auth/session";
import { loadData } from "@/lib/api/loadData";
import { getResumenComercial } from "@/features/comercial/api/comercial.api";
import { puede } from "@/lib/auth/permisos";

export const dynamic = "force-dynamic";

export default async function EntregaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pedidoResult = await loadData(() => getPedido(id));
  if (!pedidoResult.data) return notFound();
  const pedido = pedidoResult.data;
  const [entregaResult, usuario] = await Promise.all([loadData(() => getEntrega(pedido.id)), getUserFromToken()]);
  const puedeConsultarRecojo = usuario?.rol === "DESPACHO" && pedido.estado === "LISTO_PARA_ENTREGA" && entregaResult.data?.modalidad === "RECOJO_EN_LOCAL";
  const regaloResult =
    puede(usuario?.rol, "entrega.regalo") ? await loadData(() => getEntregaRegalo(pedido.id)) : null;
  const resumenResult = puede(usuario?.rol, "comercial.ver") || puedeConsultarRecojo
    ? await loadData(() => getResumenComercial(pedido.id))
    : null;

  return (
    <EntregaView
      pedidoId={pedido.id}
      pedidoCodigo={pedido.codigo}
      nombreProyecto={pedido.nombreProyecto}
      datos={entregaResult.data ?? null}
      regalo={regaloResult?.data ?? null}
      numeroGuia={pedido.numeroGuia}
      claveEntregadaEn={pedido.claveEntregadaEn}
      rol={usuario?.rol ?? null}
      pedidoEstado={pedido.estado}
      comercialCerrado={pedido.bloques.some(
        (bloque) => bloque.tipo === "COMERCIAL" && bloque.estado === "CERRADO",
      )}
      resumenComercial={resumenResult?.data ?? null}
      errorResumenComercial={resumenResult?.error ?? null}
      error={entregaResult.error}
    />
  );
}
