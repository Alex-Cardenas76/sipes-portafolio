import { getTotalPrendasPedido } from "../api/pedidos.api";
import { getBloquesPedido } from "../api/bloques.api";
import { getResumenComercial } from "@/features/comercial/api/comercial.api";
import { getPreparaciones } from "@/features/preparacion/api/preparacion.api";
import type { PedidoDetalle } from "../types/pedido";
import type { EstadoPedido } from "@/types/pedido";
import { ETAPAS_CONFIG } from "./etapasConfig";

export interface AvanceTopbar { destino: EstadoPedido; etiqueta: string }

export async function obtenerAvanceTopbar(pedido: PedidoDetalle): Promise<AvanceTopbar | null> {
  const config = ETAPAS_CONFIG[pedido.estado];
  if (!config?.siguiente || !config.siguienteLabel) return null;
  try {
    let listo = false;
    switch (pedido.estado) {
      case "BORRADOR":
        listo = config.getChecks(pedido, 0).every((check) => check.ok);
        break;
      case "EN_CONFIGURACION":
        listo = (await getTotalPrendasPedido(pedido.id)) > 0;
        break;
      case "EN_RECOLECCION": {
        const bloques = await getBloquesPedido(pedido.id);
        listo = config.getChecks(pedido, 0, bloques).every((check) => check.ok);
        break;
      }
      case "EN_REVISION": {
        const comercial = await getResumenComercial(pedido.id);
        listo = comercial.confirmacionActiva?.estado === "FIRMADA" && comercial.adelantoCompleto;
        break;
      }
      case "EN_DISENO": {
        const [bloques, preparaciones] = await Promise.all([getBloquesPedido(pedido.id), getPreparaciones(pedido.id)]);
        const lista = bloques.find((bloque) => bloque.tipo === "LISTA");
        const diseno = bloques.find((bloque) => bloque.tipo === "DISENO");
        listo = lista?.estado === "CERRADO" && diseno?.estado === "CERRADO" && preparaciones.some((preparacion) =>
          preparacion.estado === "APROBADA" && preparacion.cierreLista.id === lista.versiones?.[0]?.id && preparacion.cierreDiseno.id === diseno.versiones?.[0]?.id);
        break;
      }
    }
    return listo ? { destino: config.siguiente, etiqueta: config.siguienteLabel } : null;
  } catch {
    return null;
  }
}
