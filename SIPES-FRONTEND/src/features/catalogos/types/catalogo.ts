import type { TipoTarifa } from "@/lib/catalogos/types";

export interface CreateTipoProductoInput {
  codigo: string;
  nombre: string;
  camisetas: number;
  shorts: number;
  medias: number;
  faldas: number;
  orden?: number;
}

export interface CreateValorAtributoInput {
  atributoId: string;
  codigo: string;
  etiqueta: string;
  orden?: number;
}

export interface CreateTarifaInput {
  tipo: TipoTarifa;
  concepto: string;
  valor: number;
  base?: "PRENDA" | "CAMISETA";
  vigenteDesde: string;
  vigenteHasta?: string;
  nota?: string;
}

export interface UpdateTarifaInput {
  nota?: string;
  vigenteHasta?: string;
  activo?: boolean;
}
