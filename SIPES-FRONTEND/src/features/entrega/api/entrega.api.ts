
import { apiGet, SipesApiError } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type DatosEntrega = Esquema<"DatosEntregaRespuesta"> & {
  entregadoAgenciaEn: string | null;
  entregadoAgenciaPorId: string | null;
  costoEnvio: number | null;
  pagoEnvio: "DESTINATARIO" | "SUBLITEX" | "PAGADO" | null;
};

export type EntregaRegalo = Esquema<"EntregaRegaloRespuesta">;

export async function getEntrega(pedidoId: string): Promise<DatosEntrega | null> {
  try {
    return await apiGet<DatosEntrega>(`/api/pedidos/${encodeURIComponent(pedidoId)}/entrega`);
  } catch (error) {
    if (error instanceof SipesApiError && error.status === 404) return null;
    throw error;
  }
}

export function getEntregaRegalo(pedidoId: string): Promise<EntregaRegalo> {
  return apiGet<EntregaRegalo>(`/api/pedidos/${encodeURIComponent(pedidoId)}/entrega/regalo`);
}
