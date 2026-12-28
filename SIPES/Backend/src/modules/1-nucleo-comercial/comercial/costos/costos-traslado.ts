import { OrigenItemCosto } from '@prisma/client';
import { ItemCostoNuevo, subtotalDeItem } from './costos-calculo';

export type ItemAnterior = Pick<
  ItemCostoNuevo,
  'origen' | 'tipo' | 'claveConcepto' | 'descripcion' | 'cantidad' | 'precioCalculado' | 'precioUnitario' | 'tarifaId' | 'valorTarifaCongelado' | 'desglose' | 'motivo' | 'modificadoPorId' | 'modificadoEn'
>;

const SUFIJO_CONCEPTO_AUSENTE = ' (el concepto ya no existe en el pedido)';

function tienePrecioAcordado(item: ItemAnterior) {
  return item.origen === OrigenItemCosto.SISTEMA && item.precioCalculado !== null && !item.precioUnitario.equals(item.precioCalculado);
}

function ajusteDeRecepcion(anterior: ItemAnterior, orden: number, descripcion = anterior.descripcion): ItemCostoNuevo {
  return {
    ...anterior,
    origen: OrigenItemCosto.AJUSTE,
    descripcion,
    precioCalculado: null,
    subtotal: subtotalDeItem(anterior.tipo, anterior.cantidad, anterior.precioUnitario),
    orden,
    pendienteRevision: true,
    precioAnterior: null,
  };
}

/**
 * Conserva los ajustes de Recepción de la versión anterior sobre los conceptos recién calculados. Todo lo trasladado queda
 * pendiente de revisión: Recepción decide mantenerlo, editarlo o quitarlo.
 * - Un ajuste agregado a mano pasa tal cual.
 * - Un precio acordado sobre un concepto que sigue existiendo se mantiene; el nuevo precio calculado queda a la vista
 *   y el precio acordado anterior en `precioAnterior`.
 * - Un precio acordado sobre un concepto que ya no existe pasa como ajuste aparte, sin aplicarlo a otro concepto.
 */
export function trasladarAjustes(calculados: ItemCostoNuevo[], anteriores: ItemAnterior[]): ItemCostoNuevo[] {
  const resultado = calculados.map((item) => ({ ...item }));
  let siguienteOrden = resultado.reduce((mayor, item) => Math.max(mayor, item.orden), -1) + 1;

  for (const anterior of anteriores) {
    if (anterior.origen === OrigenItemCosto.AJUSTE) {
      resultado.push(ajusteDeRecepcion(anterior, siguienteOrden++));
      continue;
    }
    if (!tienePrecioAcordado(anterior)) continue;

    const indice = resultado.findIndex((item) => item.origen === OrigenItemCosto.SISTEMA && item.claveConcepto === anterior.claveConcepto);
    if (indice === -1) {
      resultado.push(ajusteDeRecepcion(anterior, siguienteOrden++, `${anterior.descripcion}${SUFIJO_CONCEPTO_AUSENTE}`));
      continue;
    }
    const vigente = resultado[indice];
    if (anterior.precioUnitario.equals(vigente.precioUnitario)) continue;
    resultado[indice] = {
      ...vigente,
      precioUnitario: anterior.precioUnitario,
      subtotal: subtotalDeItem(vigente.tipo, vigente.cantidad, anterior.precioUnitario),
      pendienteRevision: true,
      precioAnterior: anterior.precioUnitario,
      motivo: anterior.motivo,
      modificadoPorId: anterior.modificadoPorId,
      modificadoEn: anterior.modificadoEn,
    };
  }
  return resultado;
}
