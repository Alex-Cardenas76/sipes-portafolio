import { redirect } from "next/navigation";
import { SipesApiError } from "./http";
import { RUTA_SESION_EXPIRADA } from "./errores";

export interface LoadDataResult<T> {
  data: T | null;
  error: string | null;
}

const GENERIC_ERROR = "No se pudieron cargar los datos.";

/**
 * Ejecuta una consulta de la API y devuelve los datos junto con un mensaje
 * legible en lugar de propagar la excepción, para que la vista pueda mostrar
 * un aviso en línea y seguir renderizando con datos vacíos.
 *
 * Excepción: si el backend responde 401 (token vencido o cuenta desactivada) no tiene
 * sentido mostrar un aviso en línea; se manda al login por `/sesion/expirada`.
 * Solo usar desde Server Components (usa `redirect`).
 */
export async function loadData<T>(fn: () => Promise<T>): Promise<LoadDataResult<T>> {
  let error: unknown;
  try {
    return { data: await fn(), error: null };
  } catch (e) {
    error = e;
  }

  if (error instanceof SipesApiError) {
    if (error.esSesionExpirada) redirect(RUTA_SESION_EXPIRADA);
    return { data: null, error: error.message };
  }
  return { data: null, error: GENERIC_ERROR };
}
