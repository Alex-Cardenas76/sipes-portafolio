import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type Preparacion = Esquema<"PreparacionRespuesta">;
export type EnlacesPreparacion = Pick<Preparacion, "enlaceCorel" | "enlaceZipTiff">;
export type PartePreparacion = Esquema<"PartePreparacionRespuesta">;
export const getPreparaciones = (pedidoId: string) => apiGet<Preparacion[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/preparaciones`);
export const getPreparacion = (id: string) => apiGet<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}`);
export const guardarEnlaces = (id: string, enlaces: EnlacesPreparacion) =>
  apiPut<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/enlaces`, enlaces);
export const crearPreparacion = (pedidoId: string) => apiPost<Preparacion>(`/api/pedidos/${encodeURIComponent(pedidoId)}/preparaciones`, {});
export const getPreviewParte = (id: string, parteId: string) => apiGet<Esquema<"EnlacePreviewPreparacionRespuesta">>(`/api/preparaciones/${encodeURIComponent(id)}/partes/${encodeURIComponent(parteId)}/preview`);
export const crearParte = (id: string, data: FormData) => apiPost<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/partes`, data);
export const actualizarParte = (id: string, parteId: string, data: FormData) => apiPut<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/partes/${encodeURIComponent(parteId)}`, data);
export const eliminarParte = (id: string, parteId: string) => apiDelete<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/partes/${encodeURIComponent(parteId)}`);
export const ejecutarPreparacion = (id: string, accion: "enviar-revision" | "aprobar", body: object = {}) => apiPost<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/${accion}`, body);
export const observarPreparacion = (id: string, comentario: string) => apiPost<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/observar`, { comentario });
export const verificarParte = (id: string, parteId: string) => apiPost<Preparacion>(`/api/preparaciones/${encodeURIComponent(id)}/partes/${encodeURIComponent(parteId)}/verificar`, {});
export type ReferenciaPreparacion = Esquema<"ReferenciaPreparacionRespuesta">;
export type FilaReferencia = Esquema<"FilaReferenciaRespuesta">;
export const getReferenciaPreparacion = (id: string) => apiGet<ReferenciaPreparacion>(`/api/preparaciones/${encodeURIComponent(id)}/referencia`);
