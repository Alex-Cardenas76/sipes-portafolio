import type { AtributoCatalogo } from "./types";

/** Codigo del atributo del catalogo que define el corte de la prenda (Recto, Entallado, Princesa). */
export const CODIGO_ATRIBUTO_CORTE = "CORTE";

/** Opciones de corte activas, en el orden del catalogo, listas para un selector. */
export function opcionesCorte(atributos: AtributoCatalogo[]): Array<{ value: string; label: string }> {
  const atributo = atributos.find((item) => item.codigo === CODIGO_ATRIBUTO_CORTE);
  return (atributo?.valores ?? [])
    .filter((valor) => valor.activo)
    .sort((a, b) => a.orden - b.orden)
    .map((valor) => ({ value: valor.id, label: valor.etiqueta }));
}
