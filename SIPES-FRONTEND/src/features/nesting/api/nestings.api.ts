import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type Nesting = Esquema<"NestingRespuesta">;
export type Preparacion = Esquema<"PreparacionRespuesta">;
export const getNestings = (pedidoId?: string, telaId?: string) => {
  const q = new URLSearchParams(); if (pedidoId) q.set("pedidoId", pedidoId); if (telaId) q.set("telaId", telaId);
  return apiGet<Nesting[]>(`/api/nestings${q.size ? `?${q}` : ""}`);
};
export const getNesting = (id: string) => apiGet<Nesting>(`/api/nestings/${encodeURIComponent(id)}`);
export const crearNesting = (data: FormData) => apiPost<Nesting>("/api/nestings", data);
export const actualizarNesting = (id: string, largoTotalCm: number) => apiPatch<Nesting>(`/api/nestings/${encodeURIComponent(id)}`, { largoTotalCm });
export const agregarParte = (id: string, data: Esquema<"CrearParteNestingDto">) => apiPost<Nesting>(`/api/nestings/${encodeURIComponent(id)}/partes`, data);
export const quitarParte = (id: string, parteId: string) => apiDelete<Nesting>(`/api/nestings/${encodeURIComponent(id)}/partes/${encodeURIComponent(parteId)}`);
export const getPreparaciones = (pedidoId: string) => apiGet<Preparacion[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/preparaciones`);
export const getPreview = (id: string) => apiGet<Esquema<"EnlacePreviewNestingRespuesta">>(`/api/nestings/${encodeURIComponent(id)}/preview`);
