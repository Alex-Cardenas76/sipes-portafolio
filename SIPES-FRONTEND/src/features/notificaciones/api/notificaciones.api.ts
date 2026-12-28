import { apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type Notificacion = Esquema<"NotificacionRespuesta">;

function consultaNotificaciones(pedidoId?: string, soloNoLeidas = false) {
  const params = new URLSearchParams();
  if (pedidoId !== undefined) params.set("pedidoId", pedidoId);
  if (soloNoLeidas) params.set("noLeidas", "true");
  return params.size ? `?${params}` : "";
}

export function getNotificaciones(soloNoLeidas: boolean, pedidoId?: string) {
  return apiGet<Notificacion[]>(`/api/notificaciones${consultaNotificaciones(pedidoId, soloNoLeidas)}`);
}

export function marcarNotificacionLeida(id: string, pedidoId?: string) {
  return apiPatch<Notificacion>(`/api/notificaciones/${encodeURIComponent(id)}/leida${consultaNotificaciones(pedidoId)}`);
}

export function marcarTodasLeidas(pedidoId?: string) {
  return apiPatch<Esquema<"NotificacionesMarcadasRespuesta">>(`/api/notificaciones/leidas${consultaNotificaciones(pedidoId)}`);
}

export type PreparacionDisponible = Esquema<"PreparacionDisponibleRespuesta">;

export function getPreparacionesDisponibles() {
  return apiGet<PreparacionDisponible[]>("/api/notificaciones/preparaciones-disponibles");
}

export function tomarPreparacion(pedidoId: string) {
  return apiPost<Esquema<"PreparacionTomadaRespuesta">>(`/api/notificaciones/preparaciones-disponibles/${encodeURIComponent(pedidoId)}/tomar`, {});
}
