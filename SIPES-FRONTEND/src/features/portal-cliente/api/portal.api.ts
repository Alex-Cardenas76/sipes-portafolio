import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api/http";
import type { AtributoCatalogo, TallaCatalogo, UbicacionPersonalizacionCatalogo } from "@/lib/catalogos/types";
import type { Esquema } from "@/types/api";
export const getListaPortal = (token: string) =>
  apiGet<Esquema<"ListaPortalClienteRespuesta">>(`/api/publico/lista/${encodeURIComponent(token)}`);
export type DisenoPortal = Esquema<"DisenoPortalRespuesta">;

const rutaPublica = (token: string, ruta: string) => `/api/publico/lista/${encodeURIComponent(token)}${ruta}`;

export const getTallasPortal = (token: string, tipoProductoId?: string) =>
  apiGet<TallaCatalogo[]>(
    rutaPublica(token, `/catalogos/tallas${tipoProductoId ? `?tipoProductoId=${encodeURIComponent(tipoProductoId)}` : ""}`),
  );
export async function getUbicacionesPortal(token: string): Promise<UbicacionPersonalizacionCatalogo[]> {
  const ubicaciones = await apiGet<Esquema<"UbicacionRespuesta">[]>(rutaPublica(token, "/catalogos/ubicaciones"));
  return ubicaciones.map((ubicacion) => ({
    id: ubicacion.id,
    codigo: ubicacion.codigo,
    etiqueta: ubicacion.nombre,
    orden: ubicacion.orden,
    activo: ubicacion.activo,
    tiposProductoIds: ubicacion.tiposProductoIds,
  }));
}
export const getAtributosPortal = (token: string) => apiGet<AtributoCatalogo[]>(rutaPublica(token, "/catalogos/atributos"));
export const getDisenosPortal = (token: string) => apiGet<DisenoPortal[]>(rutaPublica(token, "/disenos"));
export interface NuevaPersonalizacionPortal {
  prendaId: string;
  ubicacionId: string;
  contenido: string;
}

export interface NuevaExcepcionPortal {
  prendaId: string;
  atributoId: string;
  valorAtributoId: string;
  motivo?: string;
}

export const crearPersonalizacion = (token: string, datos: NuevaPersonalizacionPortal) =>
  apiPost<Esquema<"PersonalizacionPortalRespuesta">>(rutaPublica(token, "/personalizaciones"), datos);
export const eliminarPersonalizacion = (token: string, id: string) =>
  apiDelete<Esquema<"EliminacionPortalRespuesta">>(rutaPublica(token, `/personalizaciones/${encodeURIComponent(id)}`));
export const crearExcepcion = (token: string, datos: NuevaExcepcionPortal) =>
  apiPost<Esquema<"ExcepcionPortalRespuesta">>(rutaPublica(token, "/excepciones"), datos);
export const eliminarExcepcion = (token: string, id: string) =>
  apiDelete<Esquema<"EliminacionPortalRespuesta">>(rutaPublica(token, `/excepciones/${encodeURIComponent(id)}`));
export const confirmarLista = (token: string) =>
  apiPost<Esquema<"ConfirmacionListaPortalRespuesta">>(`/api/publico/lista/${encodeURIComponent(token)}/confirmar`, {});
export const crearParticipante = (token: string, grupoId: string, nombrePersona: string) =>
  apiPost<Esquema<"ParticipantePortalRespuesta">>(
    `/api/publico/lista/${encodeURIComponent(token)}/grupos/${encodeURIComponent(grupoId)}/participantes`,
    { nombrePersona },
  );
export const actualizarParticipante = (token: string, id: string, nombrePersona: string) =>
  apiPatch<Esquema<"ParticipantePortalRespuesta">>(
    `/api/publico/lista/${encodeURIComponent(token)}/participantes/${encodeURIComponent(id)}`,
    { nombrePersona },
  );
export const eliminarParticipante = (token: string, id: string) =>
  apiDelete<Esquema<"EliminacionPortalRespuesta">>(
    `/api/publico/lista/${encodeURIComponent(token)}/participantes/${encodeURIComponent(id)}`,
  );
export const crearPrenda = (token: string, data: Esquema<"CreatePrendaDto">) =>
  apiPost<Esquema<"PrendaPortalRespuesta">>(rutaPublica(token, "/prendas"), data);
export const actualizarPrenda = (token: string, id: string, data: Esquema<"UpdatePrendaDto">) =>
  apiPatch<Esquema<"PrendaPortalRespuesta">>(`/api/publico/lista/${encodeURIComponent(token)}/prendas/${encodeURIComponent(id)}`, data);
export const eliminarPrenda = (token: string, id: string) =>
  apiDelete<Esquema<"EliminacionPortalRespuesta">>(rutaPublica(token, `/prendas/${encodeURIComponent(id)}`));
export const getImagenMockup = (token: string, versionId: string) =>
  apiGet<Esquema<"ImagenMockupPortalRespuesta">>(
    `/api/publico/lista/${encodeURIComponent(token)}/disenos/versiones/${encodeURIComponent(versionId)}/imagen`,
  );
