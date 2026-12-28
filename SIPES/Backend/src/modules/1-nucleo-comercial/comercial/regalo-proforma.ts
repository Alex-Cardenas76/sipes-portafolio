import { Prisma, TipoItemProforma, TipoRegalo, TipoTarifa } from '@prisma/client';
import { ANCHO_BANDEROLA_REGALO_CM, LARGO_BANDEROLA_REGALO_CM } from '../../../core/utils/reglas-comerciales';
import { AcuerdoDeRegalo, cantidadAcordada } from '../regalos/reglas-regalo';

export interface TarifaRegalo {
  id: string;
  tipo: TipoTarifa;
  concepto: string;
  valor: Prisma.Decimal;
}

export interface DatosRegalo {
  regalos: AcuerdoDeRegalo[];
  camisetasDeRegaloRegistradas: number;
}

export interface ItemRegalo {
  tipo: TipoItemProforma;
  descripcion: string;
  cantidad: number;
  tarifaId?: string;
  precioUnitario?: number;
}

export interface ResultadoRegalo {
  items: ItemRegalo[];
  advertencias: string[];
}

const CONCEPTO_SIN_COBRO = 'OBSEQUIO';
const CENTIMETROS_POR_METRO = 100;

export function textoMetros(centimetros: number) {
  return `${centimetros / CENTIMETROS_POR_METRO} m`;
}

/** Los regalos del cierre de la Lista llegan como JSON; se descartan los tipos que no se reconocen. */
export function acuerdosDeRegalo(regalos: Array<{ tipo: string; cantidad: number }> | undefined): AcuerdoDeRegalo[] {
  const tiposValidos = Object.values(TipoRegalo) as string[];
  return (regalos ?? [])
    .filter((regalo) => tiposValidos.includes(regalo.tipo) && regalo.cantidad > 0)
    .map((regalo) => ({ tipo: regalo.tipo as TipoRegalo, cantidad: regalo.cantidad }));
}

function tarifaSinCobro(tarifas: TarifaRegalo[]) {
  return tarifas.find((tarifa) => tarifa.tipo === TipoTarifa.ADICIONAL && tarifa.concepto === CONCEPTO_SIN_COBRO);
}

/**
 * Líneas de los regalos acordados que no son prendas: la cinta de capitán y la banderola de 180 x 100 cm, a precio de
 * obsequio. Las camisetas de regalo salen de las prendas de tipo regalo de la Lista. Una banderola de otro tamaño no es
 * un regalo: Recepción la agrega como adicional.
 */
export function itemsDeRegalo(datos: DatosRegalo, tarifas: TarifaRegalo[]): ResultadoRegalo {
  const items: ItemRegalo[] = [];
  const advertencias: string[] = [];
  const sinCobro = tarifaSinCobro(tarifas);

  const camisetasAcordadas = cantidadAcordada(datos.regalos, TipoRegalo.CAMISETA);
  if (camisetasAcordadas > datos.camisetasDeRegaloRegistradas) {
    advertencias.push(
      `Se acordaron ${camisetasAcordadas} ${camisetasAcordadas === 1 ? 'camiseta' : 'camisetas'} de regalo y la Lista registra ${datos.camisetasDeRegaloRegistradas}; agregue las prendas de regalo.`,
    );
  }

  const cintas = cantidadAcordada(datos.regalos, TipoRegalo.CINTA_CAPITAN);
  if (cintas > 0) {
    if (sinCobro) items.push({ tipo: TipoItemProforma.ADICIONAL, descripcion: 'Cinta de capitán (regalo)', cantidad: cintas, tarifaId: sinCobro.id });
    else advertencias.push('No hay tarifa ADICIONAL OBSEQUIO: la cinta de capitán de regalo no se listó.');
  }

  const banderolas = cantidadAcordada(datos.regalos, TipoRegalo.BANDEROLA);
  if (banderolas > 0) {
    const medida = `${textoMetros(LARGO_BANDEROLA_REGALO_CM)} x ${textoMetros(ANCHO_BANDEROLA_REGALO_CM)}`;
    if (sinCobro) items.push({ tipo: TipoItemProforma.ADICIONAL, descripcion: `Banderola de regalo (${medida})`, cantidad: banderolas, tarifaId: sinCobro.id });
    else advertencias.push('No hay tarifa ADICIONAL OBSEQUIO: la banderola de regalo no se listó.');
  }

  return { items, advertencias };
}
