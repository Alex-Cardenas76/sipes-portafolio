export interface ResultadoAccion<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
  sesionExpirada?: boolean;
  /** Solo al emitir una proforma: el número de cotización que toca si el enviado ya se tomó. */
  numeroEsperado?: string;
  /** Solo al cerrar o confirmar la Lista: los mínimos que no se cumplen, ya redactados para mostrarlos tal cual. */
  incumplimientos?: string[];
}

export const RUTA_SESION_EXPIRADA = "/sesion/expirada";
