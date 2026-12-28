import { apiGet } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import type { PedidoDetalle, PedidoResumen } from "../types/pedido";

export interface GetPedidosParams {
  estado?: string;
  clienteId?: string;
  q?: string;
  deporte?: string;
  disenadorId?: string;
}

export function getPedidos(params?: GetPedidosParams) {
  const query = new URLSearchParams();
  const filtros = ["estado", "clienteId", "q", "deporte", "disenadorId"] as const;
  for (const filtro of filtros) {
    const valor = params?.[filtro]?.trim();
    if (valor) query.set(filtro, valor);
  }
  const qs = query.toString();
  return apiGet<PedidoResumen[]>(`/api/pedidos${qs ? `?${qs}` : ""}`);
}

export function getPedido(id: string) {
  return apiGet<PedidoDetalle>(`/api/pedidos/${encodeURIComponent(id)}`);
}

export async function getTotalPrendasPedido(id: string): Promise<number> {
  const grupos = await apiGet<Esquema<"GrupoRespuesta">[]>(
    `/api/pedidos/${encodeURIComponent(id)}/grupos`,
  );
  return grupos.reduce((total, grupo) => total + grupo.cantidadContratada, 0);
}
