import { apiGet, apiPut } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type BanderolasPedido = Esquema<"BanderolasPedidoRespuesta">;
export type Banderola = Esquema<"BanderolaRespuesta">;
export type EstadoBanderola = Banderola["estado"];
export type EnlaceReferencia = Esquema<"EnlacePreviewPreparacionRespuesta">;

const ruta = (pedidoId: string) => `/api/pedidos/${encodeURIComponent(pedidoId)}/banderolas`;

export function getBanderolas(pedidoId: string): Promise<BanderolasPedido> {
  return apiGet<BanderolasPedido>(ruta(pedidoId));
}

export function guardarBanderola(pedidoId: string, numero: number, datos: FormData): Promise<BanderolasPedido> {
  return apiPut<BanderolasPedido>(`${ruta(pedidoId)}/${numero}`, datos);
}

export function getReferenciaBanderola(pedidoId: string, numero: number): Promise<EnlaceReferencia> {
  return apiGet<EnlaceReferencia>(`${ruta(pedidoId)}/${numero}/referencia`);
}
