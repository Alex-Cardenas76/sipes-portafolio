/** Los diez estados del backend (CambiarEstadoDto.estado). `ENTREGADO` y `CANCELADO` son terminales. */
export type EstadoPedido =
  | "BORRADOR"
  | "EN_CONFIGURACION"
  | "EN_RECOLECCION"
  | "EN_REVISION"
  | "EN_DISENO"
  | "COLA_PRODUCCION"
  | "EN_PRODUCCION"
  | "LISTO_PARA_ENTREGA"
  | "ENTREGADO"
  | "CANCELADO";
