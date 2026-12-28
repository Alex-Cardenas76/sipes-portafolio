import type { FilaReferencia } from "../api/preparacion.api";

export const SIN_DATO = "—";
export const TODOS = "TODOS";

const ETIQUETA_GENERO: Record<string, string> = {
  HOMBRE: "Hombre",
  MUJER: "Mujer",
  NINO: "Niño",
  NINA: "Niña",
  SIN_ESPECIFICAR: "Sin especificar",
};

const ETIQUETA_TIPO_PRENDA: Record<string, string> = {
  VENTA: "Venta",
  OBSEQUIO: "Regalo",
  MUESTRA: "Muestra",
};

export function texto(valor: string | null | undefined): string {
  return valor?.trim() ? valor : SIN_DATO;
}

export function etiquetaGenero(valor: string | null): string {
  return valor ? (ETIQUETA_GENERO[valor] ?? valor) : SIN_DATO;
}

export function etiquetaTipoPrenda(valor: string | null): string {
  return valor ? (ETIQUETA_TIPO_PRENDA[valor] ?? valor) : SIN_DATO;
}

export function tallaDe(fila: FilaReferencia): string {
  const tallas = [fila.tallaEtiqueta, fila.tallaShortEtiqueta].filter(Boolean);
  return tallas.length > 0 ? tallas.join(" / ") : SIN_DATO;
}

export function opcionesDe(filas: FilaReferencia[], obtener: (fila: FilaReferencia) => string, etiqueta: (valor: string) => string = (valor) => valor) {
  const valores = [...new Set(filas.map(obtener))].sort((a, b) => a.localeCompare(b, "es"));
  return [{ value: TODOS, label: "Todos" }, ...valores.map((valor) => ({ value: valor, label: etiqueta(valor) }))];
}
