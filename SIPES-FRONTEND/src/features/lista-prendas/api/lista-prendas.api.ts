import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type GrupoRespuesta = Esquema<"GrupoRespuesta">;
export type CreateGrupoDto = Esquema<"CreateGrupoDto">;
export type UpdateGrupoDto = Esquema<"UpdateGrupoDto">;
export type EliminacionGrupoRespuesta = Esquema<"EliminacionGrupoRespuesta">;

export type ParticipanteRespuesta = Esquema<"ParticipanteRespuesta">;
export type ParticipanteDetalleRespuesta = Esquema<"ParticipanteDetalleRespuesta">;
export type ParticipanteEnGrupoRespuesta = Esquema<"ParticipanteEnGrupoRespuesta">;
export type CreateParticipanteDto = Esquema<"CreateParticipanteDto">;
export type UpdateParticipanteDto = Esquema<"UpdateParticipanteDto">;
export type EliminacionParticipanteRespuesta = Esquema<"EliminacionParticipanteRespuesta">;

export type PrendaDetalleRespuesta = Esquema<"PrendaDetalleRespuesta">;
export type PrendaEnGrupoRespuesta = Esquema<"PrendaEnGrupoRespuesta">;
export type CreatePrendaDto = Esquema<"CreatePrendaDto">;
export type UpdatePrendaDto = Esquema<"UpdatePrendaDto">;
export type EliminacionPrendaRespuesta = Esquema<"EliminacionPrendaRespuesta">;
export type ValoresEfectivosPrendaRespuesta = Esquema<"ValoresEfectivosPrendaRespuesta">;
export type ValorEfectivoPrendaRespuesta = Esquema<"ValorEfectivoPrendaRespuesta">;
export type ExcepcionEnGrupoRespuesta = Esquema<"ExcepcionEnGrupoRespuesta">;
export type PersonalizacionEnGrupoRespuesta = Esquema<"PersonalizacionEnGrupoRespuesta">;

export type CargaMasivaFilaDto = Esquema<"CargaMasivaFilaDto">;
export type CargaMasivaDto = Esquema<"CargaMasivaDto">;
export type CargaMasivaPrendasRespuesta = Esquema<"CargaMasivaPrendasRespuesta">;

export type CreateExcepcionDto = Esquema<"CreateExcepcionDto">;
export type ActualizarExcepcionDto = Esquema<"ActualizarExcepcionDto">;
export type ExcepcionPrendaRespuesta = Esquema<"ExcepcionPrendaRespuesta">;
export type EliminacionExcepcionRespuesta = Esquema<"EliminacionExcepcionRespuesta">;

export type CreatePersonalizacionDto = Esquema<"CreatePersonalizacionDto">;
export type ActualizarPersonalizacionDto = Esquema<"ActualizarPersonalizacionDto">;
export type PersonalizacionRespuesta = Esquema<"PersonalizacionRespuesta">;
export type EliminacionPersonalizacionRespuesta = Esquema<"EliminacionPersonalizacionRespuesta">;
export type AplicarPersonalizacionGrupoDto = Esquema<"AplicarPersonalizacionGrupoDto">;
export type AplicacionPersonalizacionGrupoRespuesta = Esquema<"AplicacionPersonalizacionGrupoRespuesta">;

export type DiagnosticoCierreListaRespuesta = Esquema<"DiagnosticoCierreListaRespuesta">;
export type AlertaCierreListaRespuesta = Esquema<"AlertaCierreListaRespuesta">;
export type ResumenProduccionRespuesta = Esquema<"ResumenProduccionRespuesta">;

export type EnlaceClienteCreadoRespuesta = Esquema<"EnlaceClienteCreadoRespuesta">;
export type RevocacionEnlaceClienteRespuesta = Esquema<"RevocacionEnlaceClienteRespuesta">;

export type DisenoRespuesta = Esquema<"DisenoRespuesta">;
export type BloqueRespuesta = Esquema<"BloqueRespuesta">;

export function getGruposPedido(pedidoId: string): Promise<GrupoRespuesta[]> {
  return apiGet<GrupoRespuesta[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/grupos`);
}

export function crearGrupo(pedidoId: string, data: CreateGrupoDto): Promise<GrupoRespuesta> {
  return apiPost<GrupoRespuesta>(`/api/pedidos/${encodeURIComponent(pedidoId)}/grupos`, data);
}

export function actualizarGrupo(id: string, data: UpdateGrupoDto): Promise<GrupoRespuesta> {
  return apiPatch<GrupoRespuesta>(`/api/grupos/${encodeURIComponent(id)}`, data);
}

export function eliminarGrupo(id: string): Promise<EliminacionGrupoRespuesta> {
  return apiDelete<EliminacionGrupoRespuesta>(`/api/grupos/${encodeURIComponent(id)}`);
}

export function crearParticipante(grupoId: string, data: CreateParticipanteDto): Promise<ParticipanteRespuesta> {
  return apiPost<ParticipanteRespuesta>(`/api/grupos/${encodeURIComponent(grupoId)}/participantes`, data);
}

export function actualizarParticipante(id: string, data: UpdateParticipanteDto): Promise<ParticipanteRespuesta> {
  return apiPatch<ParticipanteRespuesta>(`/api/participantes/${encodeURIComponent(id)}`, data);
}

export function eliminarParticipante(id: string): Promise<EliminacionParticipanteRespuesta> {
  return apiDelete<EliminacionParticipanteRespuesta>(`/api/participantes/${encodeURIComponent(id)}`);
}

export function crearPrenda(data: CreatePrendaDto): Promise<PrendaDetalleRespuesta> {
  return apiPost<PrendaDetalleRespuesta>("/api/prendas", data);
}

export function actualizarPrenda(id: string, data: UpdatePrendaDto): Promise<PrendaDetalleRespuesta> {
  return apiPatch<PrendaDetalleRespuesta>(`/api/prendas/${encodeURIComponent(id)}`, data);
}

export function eliminarPrenda(id: string): Promise<EliminacionPrendaRespuesta> {
  return apiDelete<EliminacionPrendaRespuesta>(`/api/prendas/${encodeURIComponent(id)}`);
}

export function getValoresEfectivosPrenda(prendaId: string): Promise<ValoresEfectivosPrendaRespuesta> {
  return apiGet<ValoresEfectivosPrendaRespuesta>(`/api/prendas/${encodeURIComponent(prendaId)}/valores-efectivos`);
}

export function cargaMasivaPrendas(
  grupoId: string,
  data: CargaMasivaDto,
): Promise<CargaMasivaPrendasRespuesta> {
  return apiPost<CargaMasivaPrendasRespuesta>(
    `/api/grupos/${encodeURIComponent(grupoId)}/prendas/carga-masiva`,
    data,
  );
}

export function crearExcepcion(data: CreateExcepcionDto): Promise<ExcepcionPrendaRespuesta> {
  return apiPost<ExcepcionPrendaRespuesta>("/api/excepciones-prenda", data);
}

export function actualizarExcepcion(id: string, data: ActualizarExcepcionDto): Promise<ExcepcionPrendaRespuesta> {
  return apiPatch<ExcepcionPrendaRespuesta>(`/api/excepciones-prenda/${encodeURIComponent(id)}`, data);
}

export function eliminarExcepcion(id: string): Promise<EliminacionExcepcionRespuesta> {
  return apiDelete<EliminacionExcepcionRespuesta>(`/api/excepciones-prenda/${encodeURIComponent(id)}`);
}

export function crearPersonalizacion(data: CreatePersonalizacionDto): Promise<PersonalizacionRespuesta> {
  return apiPost<PersonalizacionRespuesta>("/api/personalizaciones", data);
}

export function actualizarPersonalizacion(
  id: string,
  data: ActualizarPersonalizacionDto,
): Promise<PersonalizacionRespuesta> {
  return apiPatch<PersonalizacionRespuesta>(`/api/personalizaciones/${encodeURIComponent(id)}`, data);
}

export function eliminarPersonalizacion(id: string): Promise<EliminacionPersonalizacionRespuesta> {
  return apiDelete<EliminacionPersonalizacionRespuesta>(`/api/personalizaciones/${encodeURIComponent(id)}`);
}

export function aplicarPersonalizacionGrupo(
  grupoId: string,
  data: AplicarPersonalizacionGrupoDto,
): Promise<AplicacionPersonalizacionGrupoRespuesta> {
  return apiPost<AplicacionPersonalizacionGrupoRespuesta>(
    `/api/grupos/${encodeURIComponent(grupoId)}/personalizaciones`,
    data,
  );
}

export function getDiagnosticoCierreLista(pedidoId: string): Promise<DiagnosticoCierreListaRespuesta> {
  return apiGet<DiagnosticoCierreListaRespuesta>(
    `/api/pedidos/${encodeURIComponent(pedidoId)}/diagnostico-cierre-lista`,
  );
}

export function getResumenProduccion(pedidoId: string): Promise<ResumenProduccionRespuesta> {
  return apiGet<ResumenProduccionRespuesta>(
    `/api/pedidos/${encodeURIComponent(pedidoId)}/resumen-produccion`,
  );
}

export function crearEnlaceCliente(pedidoId: string): Promise<EnlaceClienteCreadoRespuesta> {
  return apiPost<EnlaceClienteCreadoRespuesta>(
    `/api/pedidos/${encodeURIComponent(pedidoId)}/enlace-cliente`,
  );
}

export function revocarEnlaceCliente(pedidoId: string): Promise<RevocacionEnlaceClienteRespuesta> {
  return apiPatch<RevocacionEnlaceClienteRespuesta>(
    `/api/pedidos/${encodeURIComponent(pedidoId)}/enlace-cliente/revocar`,
  );
}

export function getDisenosPedido(pedidoId: string): Promise<DisenoRespuesta[]> {
  return apiGet<DisenoRespuesta[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/disenos`);
}

export function getBloquesPedido(pedidoId: string): Promise<BloqueRespuesta[]> {
  return apiGet<BloqueRespuesta[]>(`/api/pedidos/${encodeURIComponent(pedidoId)}/bloques`);
}
