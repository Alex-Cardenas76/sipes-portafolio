import { apiGet, apiPut } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type RegalosPedido = Esquema<"RegalosPedidoRespuesta">;
export type ResumenRegalo = Esquema<"ResumenRegaloRespuesta">;
export type DefinirRegalos = Esquema<"DefinirRegalosDto">;
export type TipoRegalo = Esquema<"RegaloAcordadoDto">["tipo"];

export function getRegalos(pedidoId: string): Promise<RegalosPedido> {
  return apiGet<RegalosPedido>(`/api/pedidos/${encodeURIComponent(pedidoId)}/regalos`);
}

export function definirRegalos(pedidoId: string, datos: DefinirRegalos): Promise<RegalosPedido> {
  return apiPut<RegalosPedido>(`/api/pedidos/${encodeURIComponent(pedidoId)}/regalos`, datos);
}
