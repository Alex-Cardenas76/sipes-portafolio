import { Prisma, TipoPrenda, TipoRegalo } from '@prisma/client';
import { CODIGO_PRODUCTO_MANGAS } from '../../../core/utils/reglas-comerciales';
import { clasificarProducto } from '../bloques/minimos-pedido';
import { AcuerdoDeRegalo, cantidadAcordada, maximoDeRegalos, totalDeRegalos } from './reglas-regalo';

type Lectura = Pick<Prisma.TransactionClient, 'pedido' | 'prenda' | 'regaloAcordado'>;

export interface RegaloAcordadoDetalle extends AcuerdoDeRegalo {
  observaciones: string | null;
}

export interface ResumenRegaloPedido {
  /** Cada prenda de venta registrada cuenta como un producto: una camiseta, un conjunto o un kit es uno. */
  productosDeVenta: number;
  maximo: number;
  acordados: RegaloAcordadoDetalle[];
  totalAcordado: number;
  camisetasAcordadas: number;
  /** Prendas de tipo regalo (obsequio) que son camisetas y ya están registradas en la Lista. */
  camisetasRegistradas: number;
}

export async function cargarResumenRegalo(db: Lectura, pedidoId: string): Promise<ResumenRegaloPedido | null> {
  const [pedido, prendas, acordados] = await Promise.all([
    db.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } }),
    db.prenda.findMany({
      where: { grupo: { pedidoId } },
      select: {
        tipoPrenda: true,
        tipoProducto: { select: { codigo: true, cantidadCamisetas: true, cantidadShorts: true, cantidadParesMedias: true, cantidadFaldas: true } },
      },
    }),
    db.regaloAcordado.findMany({ where: { pedidoId }, select: { tipo: true, cantidad: true, observaciones: true }, orderBy: { tipo: 'asc' } }),
  ]);
  if (!pedido) return null;
  const productosDeVenta = prendas.filter((prenda) => prenda.tipoPrenda === TipoPrenda.VENTA).length;
  const camisetasRegistradas = prendas.filter(
    (prenda) => prenda.tipoPrenda === TipoPrenda.OBSEQUIO && clasificarProducto(prenda.tipoProducto, CODIGO_PRODUCTO_MANGAS) === 'CAMISETA_SUELTA',
  ).length;
  return {
    productosDeVenta,
    maximo: maximoDeRegalos(productosDeVenta),
    acordados,
    totalAcordado: totalDeRegalos(acordados),
    camisetasAcordadas: cantidadAcordada(acordados, TipoRegalo.CAMISETA),
    camisetasRegistradas,
  };
}
