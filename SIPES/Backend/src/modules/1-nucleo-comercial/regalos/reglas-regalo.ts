import { TipoRegalo } from '@prisma/client';
import { UNIDADES_POR_DOCENA_REGALO } from '../../../core/utils/reglas-comerciales';

export interface AcuerdoDeRegalo {
  tipo: TipoRegalo;
  cantidad: number;
}

export interface DatosDeRegalo {
  productosDeVenta: number;
  acordados: AcuerdoDeRegalo[];
  camisetasRegistradas: number;
}

export const NOMBRE_DE_REGALO: Record<TipoRegalo, string> = {
  [TipoRegalo.CAMISETA]: 'Camiseta',
  [TipoRegalo.CINTA_CAPITAN]: 'Cinta de capitán',
  [TipoRegalo.BANDEROLA]: 'Banderola',
};

/** Por cada 12 productos de venta se puede acordar un regalo: uno de 12 a 23, dos de 24 a 35 y así sucesivamente. */
export function maximoDeRegalos(productosDeVenta: number) {
  return Math.floor(productosDeVenta / UNIDADES_POR_DOCENA_REGALO);
}

export function totalDeRegalos(acordados: AcuerdoDeRegalo[]) {
  return acordados.reduce((suma, acuerdo) => suma + acuerdo.cantidad, 0);
}

export function cantidadAcordada(acordados: AcuerdoDeRegalo[], tipo: TipoRegalo) {
  return acordados.find((acuerdo) => acuerdo.tipo === tipo)?.cantidad ?? 0;
}

function plural(cantidad: number, singular: string, pluralTexto: string) {
  return `${cantidad} ${cantidad === 1 ? singular : pluralTexto}`;
}

/** Condiciones que impiden cerrar la Lista: lo acordado supera el máximo o hay más camisetas de regalo que las acordadas. */
export function incumplimientosDeRegalo(datos: DatosDeRegalo): string[] {
  const incumplimientos: string[] = [];
  const total = totalDeRegalos(datos.acordados);
  const maximo = maximoDeRegalos(datos.productosDeVenta);
  if (total > maximo) {
    incumplimientos.push(
      `Se acordaron ${plural(total, 'regalo', 'regalos')} y para ${plural(datos.productosDeVenta, 'producto de venta', 'productos de venta')} el máximo es ${maximo}; revise lo acordado.`,
    );
  }
  const camisetasAcordadas = cantidadAcordada(datos.acordados, TipoRegalo.CAMISETA);
  if (datos.camisetasRegistradas > camisetasAcordadas) {
    incumplimientos.push(
      `Hay ${plural(datos.camisetasRegistradas, 'camiseta de regalo registrada', 'camisetas de regalo registradas')} y solo ${plural(camisetasAcordadas, 'acordada', 'acordadas')}; acuerde el regalo o quite la prenda.`,
    );
  }
  return incumplimientos;
}

/** Aviso que no impide cerrar: se acordó una camiseta de regalo y aún no se identificó la prenda correspondiente. */
export function advertenciasDeRegalo(datos: DatosDeRegalo): string[] {
  const camisetasAcordadas = cantidadAcordada(datos.acordados, TipoRegalo.CAMISETA);
  if (camisetasAcordadas <= datos.camisetasRegistradas) return [];
  const faltan = camisetasAcordadas - datos.camisetasRegistradas;
  return [
    `Se acordaron ${plural(camisetasAcordadas, 'camiseta de regalo', 'camisetas de regalo')} y falta registrar ${plural(faltan, 'prenda', 'prendas')} de tipo regalo en la Lista.`,
  ];
}
