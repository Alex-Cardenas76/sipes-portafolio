/**
 * Tipos de lectura de los catálogos, tal como los usa la interfaz.
 *
 * Ojo: no son idénticos a la respuesta del backend. `lib/catalogos/api.ts` convierte
 * la respuesta (por ejemplo `cantidadCamisetas` pasa a `componentes.camisetas`) para que
 * las pantallas existentes sigan funcionando. Los tipos exactos del backend están en
 * `@/types/api` (por ejemplo `Esquema<"TipoProductoRespuesta">`).
 */
export interface TipoProductoCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  orden: number;
  activo: boolean;
  componentes: {
    camisetas: number;
    shorts: number;
    /** Pares de medias. */
    medias: number;
    faldas: number;
  };
}

export interface TallaCatalogo {
  id: string;
  tipoProductoId: string;
  codigo: string;
  etiqueta: string;
  orden: number;
  activo: boolean;
}

export interface ValorAtributoCatalogo {
  id: string;
  atributoId: string;
  codigo: string;
  etiqueta: string;
  orden: number;
  activo: boolean;
}

export interface AtributoCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  obligatorio: boolean;
  criticoProduccion: boolean;
  orden: number;
  activo: boolean;
  valores: ValorAtributoCatalogo[];
}

export interface UbicacionPersonalizacionCatalogo {
  id: string;
  codigo: string;
  /** El backend lo llama `nombre`. */
  etiqueta: string;
  orden: number;
  activo: boolean;
  /** Tipos de producto en los que se puede usar esta ubicación. */
  tiposProductoIds: string[];
}

/** Tipos de tarifa del backend (CreateTarifaDto.tipo). */
export type TipoTarifa = "PRODUCTO" | "TALLA" | "TELA" | "CUELLO" | "ACABADO" | "ADICIONAL";

/** `PRENDA`: se cobra una vez por conjunto. `CAMISETA`: una vez por cada camiseta del producto. */
export type BaseTarifa = "PRENDA" | "CAMISETA";

export interface TarifaCatalogo {
  id: string;
  tipo: TipoTarifa;
  concepto: string;
  base: BaseTarifa;
  /** Texto decimal con dos posiciones, por ejemplo "150.00". No operar con parseFloat. */
  valor: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
  activo: boolean;
  nota: string | null;
}

export const TIPOS_TARIFA: { value: TipoTarifa; label: string }[] = [
  { value: "PRODUCTO", label: "Producto (kit)" },
  { value: "TALLA", label: "Recargo por talla" },
  { value: "TELA", label: "Recargo por tela" },
  { value: "CUELLO", label: "Recargo por cuello" },
  { value: "ACABADO", label: "Recargo por acabado" },
  { value: "ADICIONAL", label: "Adicional" },
];

export const ETIQUETA_TIPO_TARIFA: Record<TipoTarifa, string> = {
  PRODUCTO: "Producto",
  TALLA: "Recargo talla",
  TELA: "Recargo tela",
  CUELLO: "Recargo cuello",
  ACABADO: "Recargo acabado",
  ADICIONAL: "Adicional",
};

export const ETIQUETA_BASE_TARIFA: Record<BaseTarifa, string> = {
  PRENDA: "Por producto registrado",
  CAMISETA: "Por camiseta incluida",
};
