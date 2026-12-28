import { Prisma, TipoItemProforma } from '@prisma/client';

export interface ItemDeCostos {
  tipo: keyof typeof TipoItemProforma;
  descripcion: string;
  cantidad: number;
  precioUnitario: Prisma.Decimal;
  subtotal: Prisma.Decimal;
  tarifaId: string | null;
  valorTarifaCongelado: Prisma.Decimal | null;
  desglose: Prisma.JsonValue | null;
  orden: number;
}

/**
 * Copia los ítems de una versión de costos al documento. El documento guarda su propia copia de cada concepto para que
 * un cambio posterior en las tarifas o en los costos no altere lo que ya se emitió.
 */
export function itemsDeDocumento(items: ItemDeCostos[]): Array<Omit<Prisma.ProformaItemUncheckedCreateInput, 'proformaId'>> {
  return [...items]
    .sort((a, b) => a.orden - b.orden)
    .map((item, orden) => ({
      tipo: TipoItemProforma[item.tipo],
      descripcionCongelada: item.descripcion,
      cantidad: item.cantidad,
      precioUnitario: item.precioUnitario,
      subtotal: item.subtotal,
      tarifaId: item.tarifaId,
      valorTarifaCongelado: item.valorTarifaCongelado,
      desglose: item.desglose === null ? undefined : (item.desglose as Prisma.InputJsonValue),
      orden,
    }));
}
