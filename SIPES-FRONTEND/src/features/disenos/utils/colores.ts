import type { Esquema } from "@/types/api";

export const CAMPOS_CMYK = ["cmykC", "cmykM", "cmykY", "cmykK"] as const;
export const ETIQUETAS_CMYK = ["C", "M", "Y", "K"] as const;
export const ROLES_COLOR = ["BASE", "DETALLE", "CUELLO", "MANGA", "SHORT", "OTRO"] as const;

const FORMATO_HEX = /^#[0-9A-F]{6}$/;

export type Cmyk = [number, number, number, number];

export function hexDesdeCmyk([c, m, y, k]: Cmyk) {
  const canal = (valor: number) =>
    Math.round(255 * (1 - valor / 100) * (1 - k / 100)).toString(16).padStart(2, "0");
  return `#${canal(c)}${canal(m)}${canal(y)}`.toUpperCase();
}

export function hexValido(hex: string) {
  return FORMATO_HEX.test(hex);
}

export function textoDelFormulario(form: FormData, campo: string) {
  return String(form.get(campo) ?? "").trim();
}

export function leerCmyk(form: FormData): Cmyk | null {
  const valores = CAMPOS_CMYK.map((campo) => textoDelFormulario(form, campo));
  if (valores.some((valor) => valor === "")) return null;
  const numeros = valores.map(Number);
  if (numeros.some((numero) => !Number.isFinite(numero) || numero < 0 || numero > 100)) return null;
  return numeros as Cmyk;
}

export function datosVinculo(
  colorPedidoId: string,
  form: FormData,
  orden: number,
): Esquema<"VincularColorVersionDto"> {
  const vinculo = {
    colorPedidoId,
    rol: textoDelFormulario(form, "rol"),
    rolDetalle: textoDelFormulario(form, "rolDetalle") || undefined,
    orden,
  };
  return vinculo as unknown as Esquema<"VincularColorVersionDto">;
}
