import type { EstadoPedido } from "@/types/pedido";

/** Orden del ciclo normal del pedido, de principio a fin. `CANCELADO` queda fuera: sale del ciclo. */
export const CICLO_PEDIDO: readonly EstadoPedido[] = [
  "BORRADOR",
  "EN_CONFIGURACION",
  "EN_RECOLECCION",
  "EN_REVISION",
  "EN_DISENO",
  "COLA_PRODUCCION",
  "EN_PRODUCCION",
  "LISTO_PARA_ENTREGA",
  "ENTREGADO",
];

export const ETIQUETA_ESTADO_PEDIDO: Record<EstadoPedido, string> = {
  BORRADOR: "Borrador",
  EN_CONFIGURACION: "En configuración",
  EN_RECOLECCION: "En recolección",
  EN_REVISION: "En revisión",
  EN_DISENO: "En diseño",
  COLA_PRODUCCION: "En cola de producción",
  EN_PRODUCCION: "En producción",
  LISTO_PARA_ENTREGA: "En entrega",
  ENTREGADO: "Entregado",
  CANCELADO: "Cancelado",
};

export const ESTADOS_TERMINALES: readonly EstadoPedido[] = ["ENTREGADO", "CANCELADO"];

/** Un pedido terminal no admite ningún cambio (ficha, guía, clave, pagos, proformas). */
export function esEstadoTerminal(estado: EstadoPedido): boolean {
  return ESTADOS_TERMINALES.includes(estado);
}

/** Desde COLA_PRODUCCION en adelante, Lista y Diseño no admiten escritura. */
export function listaYDisenoEditables(estado: EstadoPedido): boolean {
  const indice = CICLO_PEDIDO.indexOf(estado);
  return estado !== "CANCELADO" && indice >= 0 && indice < CICLO_PEDIDO.indexOf("COLA_PRODUCCION");
}

/** Solo se puede cancelar hasta EN_REVISION (R del backend). */
export function sePuedeCancelar(estado: EstadoPedido): boolean {
  const indice = CICLO_PEDIDO.indexOf(estado);
  return indice >= 0 && indice <= CICLO_PEDIDO.indexOf("EN_REVISION");
}
