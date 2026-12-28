import type { DisenoRespuesta } from "../api/lista-prendas.api";

/** Valor que el diseño asigna a un atributo, o null si el diseño no lo define. */
export function valorConfigurado(diseno: DisenoRespuesta | null | undefined, atributoId: string): { id: string; etiqueta: string } | null {
  const valor = diseno?.configuracion?.valores.find((item) => item.atributoId === atributoId);
  return valor ? { id: valor.valorAtributoId, etiqueta: valor.valorEtiqueta } : null;
}

/** Etiqueta que el diseño asigna a un atributo, o null si el diseño no lo define. */
export function valorDelDiseno(diseno: DisenoRespuesta | null | undefined, atributoId: string): string | null {
  return valorConfigurado(diseno, atributoId)?.etiqueta ?? null;
}
