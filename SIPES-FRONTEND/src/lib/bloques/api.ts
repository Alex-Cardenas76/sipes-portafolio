import { apiGet, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

/**
 * Bloques del pedido: DISENO, LISTA y COMERCIAL.
 * Solo Diseño y Lista se cierran y reabren a mano; Comercial lo cierra el sistema.
 * Está en `lib/` porque lo usan varias pantallas (Lista, Diseños, Historial y Resumen).
 */
export type BloqueRespuesta = Esquema<"BloqueRespuesta">;
export type CierreBloqueRespuesta = Esquema<"CierreBloqueRespuesta">;
export type TipoBloque = BloqueRespuesta["tipo"];
/** Los dos bloques que una persona puede cerrar o reabrir. */
export type TipoBloqueEditable = Exclude<TipoBloque, "COMERCIAL">;

export function getBloques(pedidoId: string) {
  return apiGet<BloqueRespuesta[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/bloques`);
}

/** `motivo` es opcional al cerrar. Si el cierre no cumple las reglas, el backend responde 409 o 400 con el motivo. */
export function cerrarBloque(pedidoId: string, tipo: TipoBloqueEditable, motivo?: string) {
  return apiPost<CierreBloqueRespuesta>(
    `/api/pedidos/${encodeURIComponent(pedidoId)}/bloques/${tipo}/cerrar`,
    motivo ? { motivo } : {},
  );
}

/** El motivo de la reapertura es obligatorio (regla R-H13). Devuelve los bloques actualizados. */
export function reabrirBloque(pedidoId: string, tipo: TipoBloqueEditable, motivoReapertura: string) {
  return apiPost<BloqueRespuesta[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/bloques/${tipo}/reabrir`, {
    motivoReapertura,
  });
}
