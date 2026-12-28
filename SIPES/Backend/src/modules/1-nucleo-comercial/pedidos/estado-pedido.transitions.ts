import { EstadoPedido } from '@prisma/client';

const TRANSICIONES: Record<EstadoPedido, EstadoPedido[]> = {
  [EstadoPedido.BORRADOR]: [EstadoPedido.EN_CONFIGURACION, EstadoPedido.CANCELADO],
  [EstadoPedido.EN_CONFIGURACION]: [EstadoPedido.EN_RECOLECCION, EstadoPedido.CANCELADO],
  [EstadoPedido.EN_RECOLECCION]: [EstadoPedido.EN_REVISION, EstadoPedido.CANCELADO],
  [EstadoPedido.EN_REVISION]: [EstadoPedido.EN_DISENO, EstadoPedido.EN_RECOLECCION, EstadoPedido.CANCELADO],
  [EstadoPedido.EN_DISENO]: [EstadoPedido.COLA_PRODUCCION, EstadoPedido.EN_RECOLECCION],
  [EstadoPedido.COLA_PRODUCCION]: [EstadoPedido.EN_PRODUCCION],
  [EstadoPedido.EN_PRODUCCION]: [EstadoPedido.LISTO_PARA_ENTREGA],
  [EstadoPedido.LISTO_PARA_ENTREGA]: [EstadoPedido.ENTREGADO],
  [EstadoPedido.ENTREGADO]: [],
  [EstadoPedido.CANCELADO]: [],
};

const RETROCESOS_POR_REAPERTURA: [EstadoPedido, EstadoPedido][] = [
  [EstadoPedido.EN_REVISION, EstadoPedido.EN_RECOLECCION],
  [EstadoPedido.EN_DISENO, EstadoPedido.EN_RECOLECCION],
];

const TERMINALES = new Set<EstadoPedido>([EstadoPedido.ENTREGADO, EstadoPedido.CANCELADO]);

const CANCELABLES = new Set<EstadoPedido>([
  EstadoPedido.BORRADOR,
  EstadoPedido.EN_CONFIGURACION,
  EstadoPedido.EN_RECOLECCION,
  EstadoPedido.EN_REVISION,
]);

export function transicionValida(actual: EstadoPedido, destino: EstadoPedido): boolean {
  return TRANSICIONES[actual].includes(destino);
}

export function esRetrocesoPorReapertura(actual: EstadoPedido, destino: EstadoPedido): boolean {
  return RETROCESOS_POR_REAPERTURA.some(([desde, hacia]) => desde === actual && hacia === destino);
}

export function esTerminal(estado: EstadoPedido): boolean {
  return TERMINALES.has(estado);
}

export function puedeCancelarse(estado: EstadoPedido): boolean {
  return CANCELABLES.has(estado);
}
