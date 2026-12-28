import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { DefinirRegalosDto } from './dto/regalos.dto';
import { maximoDeRegalos, totalDeRegalos } from './reglas-regalo';
import { cargarResumenRegalo } from './resumen-regalo';

@Injectable()
export class RegalosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async obtener(pedidoId: string) {
    const resumen = await cargarResumenRegalo(this.prisma, pedidoId);
    if (!resumen) throw new NotFoundException('Pedido no encontrado.');
    return resumen;
  }

  /**
   * Reemplaza los regalos acordados del pedido. Lo acordado no puede superar un regalo por cada 12 productos de venta
   * registrados. La cinta y la banderola se gestionan fuera de los bloques; la camiseta de regalo no cambia con la Lista
   * cerrada porque es una prenda de ella, y la banderola no cambia tras aprobar la preparación (lo impide la base).
   */
  async definir(pedidoId: string, dto: DefinirRegalosDto, actor: ActorCambio) {
    const registradoPorId = actor.usuarioId;
    if (!registradoPorId) throw new ForbiddenException('Solo un usuario puede acordar los regalos del pedido.');
    const tipos = dto.regalos.map((regalo) => regalo.tipo);
    if (new Set(tipos).size !== tipos.length) {
      throw new BadRequestException('Indique cada tipo de regalo una sola vez, con su cantidad total.');
    }

    try {
      await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        const resumen = await cargarResumenRegalo(tx, pedidoId);
        if (!resumen) throw new NotFoundException('Pedido no encontrado.');
        const total = totalDeRegalos(dto.regalos);
        if (total > resumen.maximo) {
          throw new BadRequestException(
            `Se pidieron ${total} regalos y con ${resumen.productosDeVenta} productos de venta el máximo es ${maximoDeRegalos(resumen.productosDeVenta)}.`,
          );
        }
        const actuales = await tx.regaloAcordado.findMany({ where: { pedidoId } });
        for (const actual of actuales) {
          if (!tipos.includes(actual.tipo)) await tx.regaloAcordado.delete({ where: { id: actual.id } });
        }
        for (const regalo of dto.regalos) {
          const observaciones = sanitizarTexto(regalo.observaciones)?.trim() || null;
          const actual = actuales.find((candidato) => candidato.tipo === regalo.tipo);
          if (!actual) {
            await tx.regaloAcordado.create({ data: { pedidoId, tipo: regalo.tipo, cantidad: regalo.cantidad, observaciones, registradoPorId } });
          } else if (actual.cantidad !== regalo.cantidad || actual.observaciones !== observaciones) {
            await tx.regaloAcordado.update({ where: { id: actual.id }, data: { cantidad: regalo.cantidad, observaciones } });
          }
        }
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.obtener(pedidoId);
  }
}
