import type { EstadoBanderola } from "../api/banderolas.api";

export const ETIQUETA_ESTADO_BANDEROLA: Record<EstadoBanderola, string> = {
  EN_ESPERA_DE_REFERENCIA: "En espera de referencia",
  REFERENCIA_LISTA: "Referencia lista",
  PARTE_REGISTRADA: "Parte registrada",
};

export function bloqueoDeReferencia(estadoPreparacion: string | null | undefined): string | null {
  if (estadoPreparacion === "APROBADA") return "La preparación ya fue aprobada: la referencia quedó bloqueada.";
  if (estadoPreparacion === "PARA_REVISION") return "La preparación está en revisión: obsérvala antes de cambiar la referencia.";
  return null;
}
