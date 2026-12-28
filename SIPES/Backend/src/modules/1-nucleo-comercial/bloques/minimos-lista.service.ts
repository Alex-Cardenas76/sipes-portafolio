import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, TipoPrenda } from '@prisma/client';
import { CODIGO_ATRIBUTO_TELA, CODIGO_PRODUCTO_MANGAS } from '../../../core/utils/reglas-comerciales';
import { incumplimientosDeRegalo } from '../regalos/reglas-regalo';
import { cargarResumenRegalo } from '../regalos/resumen-regalo';
import { clasificarProducto, evaluarMinimos, PrendaParaMinimos, Tela } from './minimos-pedido';

const filtroTela = { atributo: { codigo: CODIGO_ATRIBUTO_TELA } };
const valorTela = { select: { codigo: true, etiqueta: true } };

@Injectable()
export class MinimosListaService {
  async exigir(tx: Prisma.TransactionClient, pedidoId: string) {
    const [pedido, prendas, regalo] = await Promise.all([
      tx.pedido.findUnique({ where: { id: pedidoId }, select: { telaValor: valorTela } }),
      tx.prenda.findMany({
        where: { grupo: { pedidoId } },
        select: {
          tipoPrenda: true,
          tipoProducto: { select: { codigo: true, cantidadCamisetas: true, cantidadShorts: true, cantidadParesMedias: true, cantidadFaldas: true } },
          excepciones: { where: filtroTela, select: { valor: valorTela } },
          diseno: { select: { configuracion: { select: { valores: { where: filtroTela, select: { valor: valorTela } } } } } },
        },
      }),
      cargarResumenRegalo(tx, pedidoId),
    ]);

    const telaDelPedido: Tela | null = pedido?.telaValor ?? null;
    const paraMinimos: PrendaParaMinimos[] = prendas.map((prenda) => ({
      clase: clasificarProducto(prenda.tipoProducto, CODIGO_PRODUCTO_MANGAS),
      esVenta: prenda.tipoPrenda === TipoPrenda.VENTA,
      esObsequio: prenda.tipoPrenda === TipoPrenda.OBSEQUIO,
      tela: prenda.excepciones[0]?.valor ?? prenda.diseno?.configuracion?.valores[0]?.valor ?? telaDelPedido,
    }));

    const { incumplimientos } = evaluarMinimos(paraMinimos);
    if (regalo) incumplimientos.push(...incumplimientosDeRegalo(regalo));
    if (incumplimientos.length > 0) {
      throw new ConflictException({
        statusCode: 409,
        message: 'La Lista no cumple los mínimos del pedido.',
        error: 'Conflict',
        incumplimientos,
      });
    }
  }
}
