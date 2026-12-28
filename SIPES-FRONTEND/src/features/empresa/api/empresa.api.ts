import { apiGet, apiPut, SipesApiError } from "@/lib/api/http";
import type { Esquema } from "@/types/api";

export type ConfiguracionEmpresa = Esquema<"ConfiguracionEmpresaRespuesta">;
export type GuardarConfiguracionEmpresa = Esquema<"GuardarConfiguracionEmpresaDto">;

const RUTA = "/api/configuracion/empresa";

export async function getEmpresa(): Promise<ConfiguracionEmpresa | null> {
  try {
    return await apiGet<ConfiguracionEmpresa>(RUTA);
  } catch (error) {
    if (error instanceof SipesApiError && error.status === 404) return null;
    throw error;
  }
}

export function guardarEmpresa(datos: GuardarConfiguracionEmpresa): Promise<ConfiguracionEmpresa> {
  return apiPut<ConfiguracionEmpresa>(RUTA, datos);
}
