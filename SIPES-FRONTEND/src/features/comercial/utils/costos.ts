import type { Costos, ItemCostos } from "../api/costos.api";

export const ETIQUETA_TIPO_COSTO: Record<ItemCostos["tipo"], string> = {
  PRODUCTO: "Producto",
  RECARGO: "Recargo",
  ADICIONAL: "Adicional",
  ENVIO: "Envío",
  OTRO: "Otro",
  DESCUENTO: "Descuento",
};

export const ETIQUETA_ESTADO_COSTOS: Record<Costos["estado"], string> = {
  BORRADOR: "Borrador",
  CONFIRMADO: "Confirmado",
  REEMPLAZADO: "Reemplazado",
};

export function costosEditables(costos: Costos | null, bloqueado: boolean): boolean {
  return costos?.estado === "BORRADOR" && !bloqueado;
}

export function tienePrecioAcordado(item: ItemCostos): boolean {
  return item.origen === "SISTEMA" && item.precioCalculado !== null && item.precioCalculado !== item.precioUnitario;
}

export function costosVigentes(historial: Costos[]): Costos | null {
  return historial.find((costos) => costos.estado !== "REEMPLAZADO") ?? null;
}
