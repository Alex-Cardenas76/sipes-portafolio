import { ConflictException, NotFoundException } from '@nestjs/common';
import { EstadoCostos, Prisma } from '@prisma/client';
import { PrismaService } from '../../../../core/prisma/prisma.service';
import { totalesDe } from './costos-calculo';

export const detalleCostos = Prisma.validator<Prisma.CostosPedidoInclude>()({
  items: { orderBy: [{ orden: 'asc' }, { id: 'asc' }], include: { modificadoPor: { select: { nombre: true } } } },
  versionBloqueDiseno: { select: { id: true, numero: true } },
  versionBloqueLista: { select: { id: true, numero: true } },
  creadoPor: { select: { nombre: true } },
  confirmadoPor: { select: { nombre: true } },
});

export type CostosConDetalle = Prisma.CostosPedidoGetPayload<{ include: typeof detalleCostos }>;

export async function cargarCostos(db: PrismaService | Prisma.TransactionClient, id: string): Promise<CostosConDetalle> {
  const costos = await db.costosPedido.findUnique({ where: { id }, include: detalleCostos });
  if (!costos) throw new NotFoundException('Costos del pedido no encontrados.');
  return costos;
}

export function exigirBorrador(costos: { estado: EstadoCostos }, accion: string) {
  if (costos.estado !== EstadoCostos.BORRADOR) {
    throw new ConflictException(`No se puede ${accion} unos costos en estado ${costos.estado}; solo se modifican en BORRADOR.`);
  }
}

/**
 * Recalcula el subtotal y el adelanto de la versión desde la suma de sus ítems, en una sola sentencia para que
 * el porcentaje, el subtotal y el monto del adelanto siempre sean coherentes entre sí.
 */
export async function recalcularTotales(tx: Prisma.TransactionClient, costosId: string, nuevoPorcentaje?: Prisma.Decimal) {
  const [items, costos] = await Promise.all([
    tx.costosPedidoItem.findMany({ where: { costosId }, select: { subtotal: true } }),
    tx.costosPedido.findUniqueOrThrow({ where: { id: costosId }, select: { porcentajeAdelanto: true } }),
  ]);
  const porcentajeAdelanto = nuevoPorcentaje ?? costos.porcentajeAdelanto;
  const { subtotal, montoAdelantoRequerido } = totalesDe(
    items.map((item) => item.subtotal),
    porcentajeAdelanto,
  );
  await tx.costosPedido.update({ where: { id: costosId }, data: { subtotal, porcentajeAdelanto, montoAdelantoRequerido } });
}
