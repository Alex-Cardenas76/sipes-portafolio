import { apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { components } from "@/types/api-generado";
import type {
  AreaAcuse,
  Bloque,
  ComparacionVersiones,
  PendientesAcuse,
  RegistroCambio,
  SolicitudCambio,
  TipoBloque,
} from "../types/historial";

const pedidoPath = (pedidoId: string) => encodeURIComponent(pedidoId);

export function getBloques(pedidoId: string): Promise<Bloque[]> {
  return apiGet<Bloque[]>(`/api/pedidos/${pedidoPath(pedidoId)}/bloques`);
}

export function compararVersiones(
  pedidoId: string,
  tipo: TipoBloque,
  desde: number,
  hasta: number,
): Promise<ComparacionVersiones> {
  const query = new URLSearchParams({ desde: String(desde), hasta: String(hasta) });
  return apiGet<ComparacionVersiones>(
    `/api/pedidos/${pedidoPath(pedidoId)}/bloques/${tipo}/comparar?${query.toString()}`,
  );
}

export function getPendientesAcuse(pedidoId: string): Promise<PendientesAcuse> {
  return apiGet<PendientesAcuse>(
    `/api/pedidos/${pedidoPath(pedidoId)}/bloques/versiones-pendientes-acuse`,
  );
}

export function acusarVersion(
  pedidoId: string,
  versionId: string,
  area?: AreaAcuse,
): Promise<components["schemas"]["AcusarReciboRespuesta"]> {
  return apiPatch<components["schemas"]["AcusarReciboRespuesta"]>(
    `/api/pedidos/${pedidoPath(pedidoId)}/bloques/versiones/${encodeURIComponent(versionId)}/acusar`,
    area ? { area } : {},
  );
}

export function getSolicitudes(
  pedidoId: string,
  estado?: components["schemas"]["SolicitudCambioRespuesta"]["estado"],
): Promise<SolicitudCambio[]> {
  const query = estado ? `?estado=${encodeURIComponent(estado)}` : "";
  return apiGet<SolicitudCambio[]>(
    `/api/pedidos/${pedidoPath(pedidoId)}/solicitudes-cambio${query}`,
  );
}

export function crearSolicitud(
  pedidoId: string,
  data: components["schemas"]["CrearSolicitudCambioDto"],
): Promise<SolicitudCambio> {
  return apiPost<SolicitudCambio>(
    `/api/pedidos/${pedidoPath(pedidoId)}/solicitudes-cambio`,
    data,
  );
}

export function atenderSolicitud(id: string): Promise<SolicitudCambio> {
  return apiPost<SolicitudCambio>(`/api/solicitudes-cambio/${encodeURIComponent(id)}/atender`);
}

export interface FiltrosRegistros {
  pedidoId?: string;
  entidad?: string;
  entidadId?: string;
  autorUsuarioId?: string;
  campo?: string;
  origen?: "USUARIO" | "CLIENTE_ENLACE" | "SISTEMA";
  limit?: number;
}

export function getRegistros(filtros: FiltrosRegistros = {}): Promise<RegistroCambio[]> {
  const query = new URLSearchParams();
  if (filtros.pedidoId) query.set("pedidoId", filtros.pedidoId);
  if (filtros.entidad) query.set("entidad", filtros.entidad);
  if (filtros.entidadId) query.set("entidadId", filtros.entidadId);
  if (filtros.autorUsuarioId) query.set("autorUsuarioId", filtros.autorUsuarioId);
  if (filtros.campo) query.set("campo", filtros.campo);
  if (filtros.origen) query.set("origen", filtros.origen);
  query.set("limit", String(filtros.limit ?? 1000));
  return apiGet<RegistroCambio[]>(`/api/registros-cambio?${query.toString()}`);
}
