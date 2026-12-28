import { apiGet } from "@/lib/api/http";
import type {
  BloquePedidoItem,
  VersionesPendientesAcuseResponse,
} from "../types/bloque";

export async function getBloquesPedido(pedidoId: string): Promise<BloquePedidoItem[]> {
  return apiGet<BloquePedidoItem[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/bloques`);
}

export async function getVersionesPendientesAcuse(
  pedidoId: string
): Promise<VersionesPendientesAcuseResponse | null> {
  return apiGet<VersionesPendientesAcuseResponse>(
    `/api/pedidos/${encodeURIComponent(pedidoId)}/bloques/versiones-pendientes-acuse`
  );
}
