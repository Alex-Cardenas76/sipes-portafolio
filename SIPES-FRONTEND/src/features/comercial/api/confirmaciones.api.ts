import { apiGet, apiPost } from "@/lib/api/http";
import type { Esquema } from "@/types/api";
import type { CrearDocumento, EnlaceArchivoComercial, MotivoProforma } from "./comercial.api";

export type Confirmacion = Esquema<"ConfirmacionPedidoRespuesta">;
export type DocumentoConfirmacion = Esquema<"DocumentoConfirmacionRespuesta">;
export type FirmarConfirmacion = Esquema<"FirmarConfirmacionDto">;

const idSeguro = (id: string) => encodeURIComponent(id);

export function getConfirmaciones(pedidoId: string): Promise<Confirmacion[]> {
  return apiGet<Confirmacion[]>(`/api/pedidos/${idSeguro(pedidoId)}/confirmaciones`);
}

export function getConfirmacion(confirmacionId: string): Promise<Confirmacion> {
  return apiGet<Confirmacion>(`/api/confirmaciones/${idSeguro(confirmacionId)}`);
}

export function getDocumentoConfirmacion(confirmacionId: string): Promise<DocumentoConfirmacion> {
  return apiGet<DocumentoConfirmacion>(`/api/confirmaciones/${idSeguro(confirmacionId)}/documento`);
}

export function crearConfirmacion(pedidoId: string, datos: CrearDocumento): Promise<Confirmacion> {
  return apiPost<Confirmacion>(`/api/pedidos/${idSeguro(pedidoId)}/confirmaciones`, datos);
}

export function emitirConfirmacion(confirmacionId: string, datos: FormData): Promise<Confirmacion> {
  return apiPost<Confirmacion>(`/api/confirmaciones/${idSeguro(confirmacionId)}/emitir`, datos);
}

export function firmarConfirmacion(confirmacionId: string, datos: FirmarConfirmacion | FormData): Promise<Confirmacion> {
  return apiPost<Confirmacion>(`/api/confirmaciones/${idSeguro(confirmacionId)}/firmar`, datos);
}

export function rechazarConfirmacion(confirmacionId: string, datos: MotivoProforma): Promise<Confirmacion> {
  return apiPost<Confirmacion>(`/api/confirmaciones/${idSeguro(confirmacionId)}/rechazar`, datos);
}

export function anularConfirmacion(confirmacionId: string, datos: MotivoProforma): Promise<Confirmacion> {
  return apiPost<Confirmacion>(`/api/confirmaciones/${idSeguro(confirmacionId)}/anular`, datos);
}

export function getEnlaceImagenDiseno(versionId: string): Promise<Esquema<"EnlaceImagenDisenoRespuesta">> {
  return apiGet<Esquema<"EnlaceImagenDisenoRespuesta">>(`/api/disenos/versiones/${idSeguro(versionId)}/imagen`);
}

export function getPdfConfirmacion(confirmacionId: string, firmada = false): Promise<EnlaceArchivoComercial> {
  const consulta = firmada ? "?firmada=true" : "";
  return apiGet<EnlaceArchivoComercial>(`/api/confirmaciones/${idSeguro(confirmacionId)}/pdf${consulta}`);
}
