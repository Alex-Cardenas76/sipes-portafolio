import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { TipoRegalo } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { cantidadAcordada } from '../regalos/reglas-regalo';
import { cargarResumenRegalo } from '../regalos/resumen-regalo';
import { RegistrarEntregaRegaloDto } from './dto/entrega-regalo.dto';

@Injectable()
export class EntregaRegaloService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async obtener(pedidoId: string) {
    const [resumen, entregado] = await Promise.all([
      cargarResumenRegalo(this.prisma, pedidoId),
      this.prisma.entregaRegalo.findUnique({ where: { pedidoId } }),
    ]);
    if (!resumen) throw new NotFoundException('Pedido no encontrado.');
    return {
      pedidoId,
      acordados: resumen.acordados.map(({ tipo, cantidad }) => ({ tipo, cantidad })),
      camisetasRegistradas: resumen.camisetasRegistradas,
      entregado,
    };
  }

  async registrar(pedidoId: string, dto: RegistrarEntregaRegaloDto, actor: ActorCambio) {
    const observaciones = sanitizarTexto(dto.observaciones)?.trim() || null;
    if (dto.camisetasEntregadas === 0 && dto.cintasEntregadas === 0 && dto.banderolasEntregadas === 0 && !observaciones) {
      throw new BadRequestException('Si no salió nada del regalo, indique el motivo en las observaciones.');
    }
    try {
      await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        const resumen = await cargarResumenRegalo(tx, pedidoId);
        if (!resumen) throw new NotFoundException('Pedido no encontrado.');
        if (resumen.totalAcordado === 0) throw new ConflictException('El pedido no tiene regalos acordados; no hay entrega de regalo que registrar.');
        this.exigirNoMasDeLoAcordado('camisetas de regalo', dto.camisetasEntregadas, cantidadAcordada(resumen.acordados, TipoRegalo.CAMISETA));
        this.exigirNoMasDeLoAcordado('cintas de capitán', dto.cintasEntregadas, cantidadAcordada(resumen.acordados, TipoRegalo.CINTA_CAPITAN));
        this.exigirNoMasDeLoAcordado('banderolas', dto.banderolasEntregadas, cantidadAcordada(resumen.acordados, TipoRegalo.BANDEROLA));
        if (dto.camisetasEntregadas > resumen.camisetasRegistradas) {
          throw new BadRequestException(
            `No se pueden entregar ${dto.camisetasEntregadas} camisetas de regalo: la Lista registra ${resumen.camisetasRegistradas}.`,
          );
        }
        const datos = {
          camisetasEntregadas: dto.camisetasEntregadas,
          cintasEntregadas: dto.cintasEntregadas,
          banderolasEntregadas: dto.banderolasEntregadas,
          observaciones,
          registradoPorId: actor.usuarioId ?? '',
        };
        const actual = await tx.entregaRegalo.findUnique({ where: { pedidoId }, select: { id: true } });
        if (actual) await tx.entregaRegalo.update({ where: { id: actual.id }, data: datos });
        else await tx.entregaRegalo.create({ data: { pedidoId, ...datos } });
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.obtener(pedidoId);
  }

  private exigirNoMasDeLoAcordado(nombre: string, entregadas: number, acordadas: number) {
    if (entregadas > acordadas) {
      throw new BadRequestException(`No se pueden entregar ${entregadas} ${nombre}: se acordaron ${acordadas}.`);
    }
  }
}
