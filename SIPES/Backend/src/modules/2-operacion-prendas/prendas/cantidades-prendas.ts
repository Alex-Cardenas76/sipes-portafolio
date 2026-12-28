import { TipoPrenda } from '@prisma/client';

/**
 * Cantidades de un conjunto de prendas. La cantidad contratada son los productos de venta acordados con el cliente, sin
 * sumar los regalos: 13 camisetas compradas y una de regalo son 13 contratadas, 13 de venta, 1 de regalo y 14 por preparar.
 * La cinta y la banderola de regalo no son prendas: no aparecen aquí y nunca aumentan la cantidad contratada.
 */
export interface CantidadesPrendas {
  ventas: number;
  regalos: number;
  muestras: number;
  totalAPreparar: number;
}

export interface CantidadesPedido extends CantidadesPrendas {
  contratadas: number;
}

export function contarPrendas(prendas: Array<{ tipoPrenda: TipoPrenda | string }>): CantidadesPrendas {
  const ventas = prendas.filter((prenda) => prenda.tipoPrenda === TipoPrenda.VENTA).length;
  const regalos = prendas.filter((prenda) => prenda.tipoPrenda === TipoPrenda.OBSEQUIO).length;
  const muestras = prendas.filter((prenda) => prenda.tipoPrenda === TipoPrenda.MUESTRA).length;
  return { ventas, regalos, muestras, totalAPreparar: prendas.length };
}

export function cantidadesDePedido(contratadasPorGrupo: number[], prendas: Array<{ tipoPrenda: TipoPrenda | string }>): CantidadesPedido {
  return { contratadas: contratadasPorGrupo.reduce((suma, cantidad) => suma + cantidad, 0), ...contarPrendas(prendas) };
}
