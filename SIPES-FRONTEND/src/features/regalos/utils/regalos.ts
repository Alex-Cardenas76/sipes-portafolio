import type { TipoRegalo } from "../api/regalos.api";

export const TIPOS_REGALO: Array<{ tipo: TipoRegalo; nombre: string }> = [
  { tipo: "CAMISETA", nombre: "Camiseta" },
  { tipo: "CINTA_CAPITAN", nombre: "Cinta de capitán" },
  { tipo: "BANDEROLA", nombre: "Banderola" },
];

export const ETIQUETA_TIPO_REGALO: Record<TipoRegalo, string> = {
  CAMISETA: "Camiseta",
  CINTA_CAPITAN: "Cinta de capitán",
  BANDEROLA: "Banderola",
};
