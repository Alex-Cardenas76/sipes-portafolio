import { Font } from "@react-pdf/renderer";

export const ROJO = "#ED3237";
export const NAVY = "#0F1B3D";
export const GRIS_TEXTO = "#5C5C5C";
export const GRIS_CABECERA = "#555555";
export const GRIS_FILA = "#E4E4E4";

let fuentesRegistradas = false;

export function registrarFuentes(origen: string) {
  if (fuentesRegistradas) return;
  Font.register({
    family: "Inter",
    fonts: [400, 600, 700, 900].map((peso) => ({ src: `${origen}/fonts/inter/inter-${peso}.woff`, fontWeight: peso })),
  });
  Font.registerHyphenationCallback((palabra) => [palabra]);
  fuentesRegistradas = true;
}
