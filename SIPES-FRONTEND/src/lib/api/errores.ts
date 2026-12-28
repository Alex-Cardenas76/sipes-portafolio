import { SipesApiError } from "./http";
import type { ResultadoAccion } from "./resultado";

export { RUTA_SESION_EXPIRADA, type ResultadoAccion } from "./resultado";

/**
 * Convierte cualquier excepción en un resultado fallido para devolver desde una acción.
 *
 *   } catch (error) {
 *     return resultadoDeError(error, "No se pudo guardar el pedido.");
 *   }
 *
 * - Si es un error del backend (400, 403, 404, 409...) usa el mensaje que trae.
 * - Si es un 401 marca `sesionExpirada` para que la pantalla vuelva al login.
 * - Cualquier otro error usa el mensaje por defecto, sin mostrar detalles internos.
 */
export function resultadoDeError<T = undefined>(error: unknown, mensajePorDefecto: string): ResultadoAccion<T> {
  if (error instanceof SipesApiError) {
    const esperado = error.cuerpo?.numeroEsperado;
    const lista = error.cuerpo?.incumplimientos;
    const incumplimientos = Array.isArray(lista) ? lista.filter((texto): texto is string => typeof texto === "string" && texto.length > 0) : [];
    return {
      ok: false,
      error: error.message,
      sesionExpirada: error.esSesionExpirada || undefined,
      incumplimientos: incumplimientos.length > 0 ? incumplimientos : undefined,
      numeroEsperado: typeof esperado === "string" || typeof esperado === "number" ? String(esperado).padStart(2, "0") : undefined,
    };
  }
  return { ok: false, error: mensajePorDefecto };
}
