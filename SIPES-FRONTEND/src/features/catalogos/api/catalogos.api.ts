import { apiDelete, apiPatch, apiPost } from "@/lib/api/http";
import type { TipoProductoCatalogo, ValorAtributoCatalogo, TarifaCatalogo } from "@/lib/catalogos/types";
import type {
  CreateTipoProductoInput,
  CreateValorAtributoInput,
  CreateTarifaInput,
  UpdateTarifaInput,
} from "../types/catalogo";
import type { Esquema } from "@/types/api";

export async function crearTarifa(dto: CreateTarifaInput): Promise<TarifaCatalogo> {
  return apiPost<TarifaCatalogo>("/api/catalogos/tarifas", dto);
}

export async function actualizarTarifa(
  id: string,
  dto: UpdateTarifaInput
): Promise<TarifaCatalogo> {
  return apiPatch<TarifaCatalogo>(`/api/catalogos/tarifas/${encodeURIComponent(id)}`, dto);
}

export async function crearTipoProducto(
  dto: CreateTipoProductoInput
): Promise<TipoProductoCatalogo> {
  return apiPost<TipoProductoCatalogo>("/api/catalogos/tipos-producto", {
    codigo: dto.codigo,
    nombre: dto.nombre,
    orden: dto.orden,
    cantidadCamisetas: dto.camisetas,
    cantidadShorts: dto.shorts,
    cantidadParesMedias: dto.medias,
    cantidadFaldas: dto.faldas,
  });
}

export async function crearValorAtributo(
  atributoId: string,
  dto: CreateValorAtributoInput
): Promise<ValorAtributoCatalogo> {
  return apiPost<ValorAtributoCatalogo>(
    `/api/catalogos/atributos/${encodeURIComponent(atributoId)}/valores`,
    { codigo: dto.codigo, etiqueta: dto.etiqueta, orden: dto.orden }
  );
}

export const actualizarTipoProducto = (id: string, data: Esquema<"UpdateTipoProductoDto">) => apiPatch<TipoProductoCatalogo>(`/api/catalogos/tipos-producto/${encodeURIComponent(id)}`, data);
export const crearTalla = (data: Esquema<"CreateTallaDto">) => apiPost<Esquema<"TallaRespuesta">>("/api/catalogos/tallas", data);
export const actualizarTalla = (id: string, data: Esquema<"UpdateTallaDto">) => apiPatch<Esquema<"TallaRespuesta">>(`/api/catalogos/tallas/${encodeURIComponent(id)}`, data);
export const crearAtributo = (data: Esquema<"CreateAtributoDto">) => apiPost<Esquema<"AtributoRespuesta">>("/api/catalogos/atributos", data);
export const actualizarAtributo = (id: string, data: Esquema<"UpdateAtributoDto">) => apiPatch<Esquema<"AtributoRespuesta">>(`/api/catalogos/atributos/${encodeURIComponent(id)}`, data);
export const actualizarValorAtributo = (id: string, data: Esquema<"UpdateValorAtributoDto">) => apiPatch<Esquema<"ValorAtributoRespuesta">>(`/api/catalogos/valores-atributo/${encodeURIComponent(id)}`, data);
export const crearUbicacion = (data: Esquema<"CreateUbicacionDto">) => apiPost<Esquema<"UbicacionRespuesta">>("/api/catalogos/ubicaciones", data);
export const actualizarUbicacion = (id: string, data: Esquema<"UpdateUbicacionDto">) => apiPatch<Esquema<"UbicacionRespuesta">>(`/api/catalogos/ubicaciones/${encodeURIComponent(id)}`, data);
export const habilitarUbicacionProducto = (ubicacionId: string, productoId: string) => apiPost<Esquema<"UbicacionRespuesta">>(`/api/catalogos/ubicaciones/${encodeURIComponent(ubicacionId)}/tipos-producto/${encodeURIComponent(productoId)}`, {});
export const retirarUbicacionProducto = (ubicacionId: string, productoId: string) => apiDelete<Esquema<"UbicacionRespuesta">>(`/api/catalogos/ubicaciones/${encodeURIComponent(ubicacionId)}/tipos-producto/${encodeURIComponent(productoId)}`);
