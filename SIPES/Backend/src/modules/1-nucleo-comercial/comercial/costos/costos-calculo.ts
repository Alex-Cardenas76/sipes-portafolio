import { OrigenItemCosto, Prisma, TipoItemCosto } from '@prisma/client';
import { ItemAutomatico, TarifaVigente } from '../calculo-proforma';

const Decimal = Prisma.Decimal;

export interface ItemCostoNuevo {
  origen: OrigenItemCosto;
  tipo: TipoItemCosto;
  claveConcepto: string;
  descripcion: string;
  cantidad: number;
  precioCalculado: Prisma.Decimal | null;
  precioUnitario: Prisma.Decimal;
  subtotal: Prisma.Decimal;
  tarifaId: string | null;
  valorTarifaCongelado: Prisma.Decimal | null;
  desglose: Prisma.InputJsonValue | undefined;
  orden: number;
  pendienteRevision: boolean;
  precioAnterior: Prisma.Decimal | null;
  motivo: string | null;
  modificadoPorId: string | null;
  modificadoEn: Date | null;
}

export function redondear(valor: Prisma.Decimal) {
  return valor.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

/** El importe de un descuento resta; el de cualquier otro concepto suma. */
export function subtotalDeItem(tipo: TipoItemCosto, cantidad: number, precioUnitario: Prisma.Decimal) {
  const importe = redondear(precioUnitario.mul(cantidad));
  return tipo === TipoItemCosto.DESCUENTO ? importe.neg() : importe;
}

export function totalesDe(subtotales: Prisma.Decimal[], porcentajeAdelanto: Prisma.Decimal) {
  const subtotal = subtotales.reduce((suma, valor) => suma.add(valor), new Decimal(0));
  return { subtotal, montoAdelantoRequerido: redondear(subtotal.mul(porcentajeAdelanto).div(100)) };
}

function claveBase(item: ItemAutomatico) {
  return [item.tipo, item.tarifaId ?? '', item.descripcion.trim().toLowerCase()].join('|');
}

/**
 * Convierte el resultado del cálculo automático en ítems de costos con origen SISTEMA. La clave de cada concepto
 * identifica el mismo concepto entre versiones; si dos conceptos coinciden se distingue con un sufijo.
 */
export function itemsDesdeCalculo(items: ItemAutomatico[], tarifas: TarifaVigente[]): ItemCostoNuevo[] {
  const vistas = new Map<string, number>();
  return items.map((item, orden) => {
    const tarifa = item.tarifaId ? tarifas.find((candidata) => candidata.id === item.tarifaId) : undefined;
    const precioUnitario = item.precioUnitario !== undefined ? new Decimal(item.precioUnitario) : (tarifa?.valor ?? new Decimal(0));
    const base = claveBase(item);
    const repeticion = vistas.get(base) ?? 0;
    vistas.set(base, repeticion + 1);
    return {
      origen: OrigenItemCosto.SISTEMA,
      tipo: TipoItemCosto[item.tipo],
      claveConcepto: repeticion === 0 ? base : `${base}#${repeticion + 1}`,
      descripcion: item.descripcion,
      cantidad: item.cantidad,
      precioCalculado: precioUnitario,
      precioUnitario,
      subtotal: subtotalDeItem(TipoItemCosto[item.tipo], item.cantidad, precioUnitario),
      tarifaId: tarifa?.id ?? null,
      valorTarifaCongelado: tarifa?.valor ?? null,
      desglose: item.desglose?.length ? item.desglose.map(({ etiqueta, cantidad }) => ({ etiqueta, cantidad })) : undefined,
      orden,
      pendienteRevision: false,
      precioAnterior: null,
      motivo: null,
      modificadoPorId: null,
      modificadoEn: null,
    };
  });
}
