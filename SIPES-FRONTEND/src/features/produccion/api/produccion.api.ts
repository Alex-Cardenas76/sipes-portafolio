import { apiGet, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type ProduccionPedido = Esquema<"ProduccionPedidoRespuesta">;
export type ResumenProduccion = Esquema<"ResumenProduccionRespuesta">;
export type Nesting = Esquema<"NestingRespuesta">;

export const getProduccion = (pedidoId: string) => apiGet<ProduccionPedido>(`/api/pedidos/${encodeURIComponent(pedidoId)}/produccion`);
export const getResumenProduccion = (pedidoId: string) => apiGet<ResumenProduccion>(`/api/pedidos/${encodeURIComponent(pedidoId)}/resumen-produccion`);
export const getNestingsPedido = (pedidoId: string) => apiGet<Nesting[]>(`/api/nestings?pedidoId=${encodeURIComponent(pedidoId)}`);
export const iniciarProduccion = (pedidoId: string) => apiPost<ProduccionPedido>(`/api/pedidos/${encodeURIComponent(pedidoId)}/produccion/iniciar`, {});
export const finalizarProduccion = (pedidoId: string) => apiPost<ProduccionPedido>(`/api/pedidos/${encodeURIComponent(pedidoId)}/produccion/finalizar`, {});
