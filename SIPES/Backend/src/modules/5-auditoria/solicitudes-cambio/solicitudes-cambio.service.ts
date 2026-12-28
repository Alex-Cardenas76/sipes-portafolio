import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoSolicitudCambio } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { ActorCambio, AuditoriaService } from '../auditoria/auditoria.service';
import { CrearSolicitudCambioDto } from './dto/solicitud-cambio.dto';

const detalle = {
  prenda: { select: { id: true, numero: true, nombreEnPrenda: true } },
  solicitadoPor: { select: { id: true, nombre: true } },
  atendidoPor: { select: { id: true, nombre: true } },
};

@Injectable()
export class SolicitudesCambioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async listar(pedidoId: string, estado?: EstadoSolicitudCambio) {
    await this.exigirPedido(pedidoId);
    return this.prisma.solicitudCambio.findMany({
      where: { pedidoId, ...(estado ? { estado } : {}) },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      include: detalle,
    });
  }

  async crear(pedidoId: string, dto: CrearSolicitudCambioDto, actor: ActorCambio) {
    await this.exigirPedido(pedidoId);
    if (dto.prendaId) {
      const prenda = await this.prisma.prenda.findFirst({ where: { id: dto.prendaId, grupo: { pedidoId } }, select: { id: true } });
      if (!prenda) throw new BadRequestException('La prenda no pertenece al pedido.');
    }
    const descripcion = sanitizarTexto(dto.descripcion)?.trim();
    const solicitante = sanitizarTexto(dto.solicitanteNombre)?.trim();
    if (!descripcion || !solicitante) throw new BadRequestException('La descripción y quién solicita son obligatorios.');
    const id = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const solicitud = await tx.solicitudCambio.create({
        data: { pedidoId, prendaId: dto.prendaId ?? null, descripcion, solicitanteNombre: solicitante, solicitadoPorId: actor.usuarioId },
        select: { id: true },
      });
      return solicitud.id;
    });
    return this.prisma.solicitudCambio.findUnique({ where: { id }, include: detalle });
  }

  async atender(id: string, actor: ActorCambio) {
    const solicitud = await this.prisma.solicitudCambio.findUnique({ where: { id }, select: { pedidoId: true, estado: true } });
    if (!solicitud) throw new NotFoundException('Solicitud de cambio no encontrada.');
    if (solicitud.estado === EstadoSolicitudCambio.ATENDIDA) throw new ConflictException('La solicitud ya fue atendida.');
    await this.auditoria.transaccion(solicitud.pedidoId, actor, async (tx) => {
      const vigente = await tx.solicitudCambio.findUnique({ where: { id }, select: { estado: true } });
      if (vigente.estado === EstadoSolicitudCambio.ATENDIDA) throw new ConflictException('La solicitud ya fue atendida.');
      await tx.solicitudCambio.update({
        where: { id },
        data: { estado: EstadoSolicitudCambio.ATENDIDA, atendidoPorId: actor.usuarioId, atendidoEn: new Date() },
      });
    });
    return this.prisma.solicitudCambio.findUnique({ where: { id }, include: detalle });
  }

  private async exigirPedido(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
  }
}
