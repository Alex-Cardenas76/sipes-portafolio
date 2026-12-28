import type { Esquema } from "@/types/api";

export type Lista = Esquema<"ListaPortalClienteRespuesta">;
export type Grupo = Lista["grupos"][number];
export type Participante = Grupo["participantes"][number];
export type Prenda = Participante["prendas"][number];
export type Genero = Prenda["genero"];

export const GENEROS: { valor: Genero; etiqueta: string }[] = [
  { valor: "SIN_ESPECIFICAR", etiqueta: "Sin especificar" },
  { valor: "HOMBRE", etiqueta: "Hombre" },
  { valor: "MUJER", etiqueta: "Mujer" },
  { valor: "NINO", etiqueta: "Niño" },
  { valor: "NINA", etiqueta: "Niña" },
];

/** Datos que aún faltan en una prenda guardada para considerarla completa. */
export function faltantesPrenda(prenda: Prenda, cortePorPrenda = false): string[] {
  const faltan: string[] = [];
  if (cortePorPrenda && !prenda.corteValorId) faltan.push("tipo de corte");
  if (!prenda.tallaId) faltan.push("talla");
  if (!prenda.disenoId) faltan.push("diseño");
  if (!prenda.nombreEnPrenda?.trim()) faltan.push("nombre");
  if (!prenda.numero?.trim()) faltan.push("número");
  return faltan;
}

export function datosCompletos(participante: Participante, cortePorPrenda = false) {
  return participante.prendas.length > 0 && participante.prendas.every((prenda) => faltantesPrenda(prenda, cortePorPrenda).length === 0);
}

/** Texto corto de lo que falta por persona, para la lista y la revisión final. */
export function pendientesPersona(participante: Participante, cortePorPrenda = false): string {
  if (participante.prendas.length === 0) return "Sin prenda registrada";
  const faltan = new Set(participante.prendas.flatMap((prenda) => faltantesPrenda(prenda, cortePorPrenda)));
  return faltan.size ? `Falta: ${[...faltan].join(", ")}` : "";
}

export function datosPrendaDeForm(form: FormData, errorDisenos: boolean): Esquema<"UpdateFichaMinimaDto"> | null {
  if (form.get("disenoIncompatible") === "1") return null;
  const texto = (campo: string) => String(form.get(campo) ?? "").trim();
  return {
    genero: texto("genero") as Genero,
    esArquero: texto("esArquero") === "1",
    ...(texto("corteValorId") ? { corteValorId: texto("corteValorId") } : {}),
    ...(texto("tallaId") ? { tallaId: texto("tallaId") } : {}),
    ...(texto("tallaShortId") ? { tallaShortId: texto("tallaShortId") } : {}),
    ...(!errorDisenos && texto("disenoId") ? { disenoId: texto("disenoId") } : {}),
    ...(texto("nombreEnPrenda") ? { nombreEnPrenda: texto("nombreEnPrenda") } : {}),
    ...(texto("numero") ? { numero: texto("numero") } : {}),
  };
}
