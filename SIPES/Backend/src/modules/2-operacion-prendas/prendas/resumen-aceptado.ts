import { TipoRegalo } from '@prisma/client';
import { CODIGO_PRODUCTO_MANGAS } from '../../../core/utils/reglas-comerciales';
import { clasificarProducto } from '../../1-nucleo-comercial/bloques/minimos-pedido';
import { maximoDeRegalos, totalDeRegalos } from '../../1-nucleo-comercial/regalos/reglas-regalo';
import { cantidadesDePedido, CantidadesPedido } from './cantidades-prendas';

/** De dónde sale el resumen: la versión de la Lista sobre la que se aceptó la confirmación, o las prendas en curso si aún no hay aceptación. */
export const FuenteResumen = { ACEPTADA: 'ACEPTADA', EN_CURSO: 'EN_CURSO' } as const;
export type FuenteResumen = (typeof FuenteResumen)[keyof typeof FuenteResumen];

export interface ComposicionProducto {
  codigo: string;
  cantidadCamisetas: number;
  cantidadShorts: number;
  cantidadParesMedias: number;
  cantidadFaldas: number;
}

export interface ListaAceptada {
  datos?: {
    grupos?: Array<{
      cantidadContratada?: number;
      producto: { codigo: string };
      participantes: Array<{ prendas: Array<{ tipoPrenda: string; producto?: { codigo: string } }> }>;
    }>;
    regalos?: Array<{ tipo: string; cantidad: number }>;
  };
}

export interface ResumenProduccionCalculado {
  totalPrendas: number;
  camisetas: number;
  shorts: number;
  paresMedias: number;
  faldas: number;
  cantidades: CantidadesPedido;
  regalo: {
    productosDeVenta: number;
    maximo: number;
    totalAcordado: number;
    acordados: Array<{ tipo: TipoRegalo; cantidad: number }>;
    camisetasRegistradas: number;
  };
}

/**
 * Resumen de producción a partir de la versión cerrada de la Lista sobre la que se aceptó la confirmación. No depende de las
 * prendas vivas: solo cambia si hay una reapertura y una nueva aceptación.
 */
export function resumenDeListaAceptada(lista: ListaAceptada, composiciones: ComposicionProducto[]): ResumenProduccionCalculado {
  const porCodigo = new Map(composiciones.map((composicion) => [composicion.codigo, composicion]));
  const grupos = lista.datos?.grupos ?? [];
  const prendas = grupos.flatMap((grupo) => grupo.participantes.flatMap((participante) => participante.prendas.map((prenda) => ({ grupo, prenda }))));
  const suma = (campo: 'cantidadCamisetas' | 'cantidadShorts' | 'cantidadParesMedias' | 'cantidadFaldas') =>
    prendas.reduce((total, { grupo, prenda }) => total + (porCodigo.get((prenda.producto ?? grupo.producto).codigo)?.[campo] ?? 0), 0);

  const cantidades = cantidadesDePedido(
    grupos.map((grupo) => grupo.cantidadContratada ?? 0),
    prendas.map(({ prenda }) => prenda),
  );
  const acordados = (lista.datos?.regalos ?? [])
    .filter((regalo) => (Object.values(TipoRegalo) as string[]).includes(regalo.tipo) && regalo.cantidad > 0)
    .map((regalo) => ({ tipo: regalo.tipo as TipoRegalo, cantidad: regalo.cantidad }));
  const camisetasRegistradas = prendas.filter(({ grupo, prenda }) => {
    const composicion = porCodigo.get((prenda.producto ?? grupo.producto).codigo);
    return prenda.tipoPrenda === 'OBSEQUIO' && composicion !== undefined && clasificarProducto(composicion, CODIGO_PRODUCTO_MANGAS) === 'CAMISETA_SUELTA';
  }).length;

  return {
    totalPrendas: cantidades.totalAPreparar,
    camisetas: suma('cantidadCamisetas'),
    shorts: suma('cantidadShorts'),
    paresMedias: suma('cantidadParesMedias'),
    faldas: suma('cantidadFaldas'),
    cantidades,
    regalo: {
      productosDeVenta: cantidades.ventas,
      maximo: maximoDeRegalos(cantidades.ventas),
      totalAcordado: totalDeRegalos(acordados),
      acordados,
      camisetasRegistradas,
    },
  };
}
