import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPedido, TipoNotificacion } from '@prisma/client';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { ActorPedido, PedidoService } from '../../1-nucleo-comercial/pedidos/pedido.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

@Injectable()
export class ProduccionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly pedidos: PedidoService,
    private readonly notificaciones: NotificacionesService,
  ) {}

  async obtener(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true, estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    const control = await this.prisma.controlProduccion.findUnique({
      where: { pedidoId },
      include: { iniciadoPor: { select: { id: true, nombre: true } }, finalizadoPor: { select: { id: true, nombre: true } } },
    });
    return { pedidoId, estadoPedido: pedido.estado, control };
  }

  async iniciar(pedidoId: string, actor: ActorPedido) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (pedido.estado !== EstadoPedido.COLA_PRODUCCION) {
      throw new ConflictException(`Solo un pedido en COLA_PRODUCCION puede iniciar; el actual es ${pedido.estado}.`);
    }
    try {
      await this.auditoria.transaccion(pedidoId, { usuarioId: actor.id }, async (tx) => {
        const existente = await tx.controlProduccion.findUnique({ where: { pedidoId }, select: { id: true, iniciadoEn: true } });
        if (existente?.iniciadoEn) throw new ConflictException('La producción de este pedido ya fue iniciada.');
        const datos = { iniciadoPorId: actor.id, iniciadoEn: new Date() };
        if (existente) await tx.controlProduccion.update({ where: { id: existente.id }, data: datos });
        else await tx.controlProduccion.create({ data: { pedidoId, ...datos } });
        await this.pedidos.avanzarEnTransaccion(tx, pedidoId, EstadoPedido.EN_PRODUCCION, actor);
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.obtener(pedidoId);
  }

  async finalizar(pedidoId: string, actor: ActorPedido) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (pedido.estado !== EstadoPedido.EN_PRODUCCION) {
      throw new ConflictException(`Solo un pedido EN_PRODUCCION puede finalizar; el actual es ${pedido.estado}.`);
    }
    try {
      await this.auditoria.transaccion(pedidoId, { usuarioId: actor.id }, async (tx) => {
        const existente = await tx.controlProduccion.findUnique({ where: { pedidoId }, select: { id: true, finalizadoEn: true } });
        if (!existente) throw new ConflictException('La producción no tiene registro de inicio.');
        if (existente.finalizadoEn) throw new ConflictException('La producción de este pedido ya fue finalizada.');
        await tx.controlProduccion.update({ where: { id: existente.id }, data: { finalizadoPorId: actor.id, finalizadoEn: new Date() } });
        await this.pedidos.avanzarEnTransaccion(tx, pedidoId, EstadoPedido.LISTO_PARA_ENTREGA, actor);
        const [pedidoActual, entrega] = await Promise.all([
          tx.pedido.findUnique({ where: { id: pedidoId }, select: { codigo: true } }),
          tx.datosEntrega.findUnique({ where: { pedidoId }, select: { id: true } }),
        ]);
        await this.notificaciones.notificar(tx, {
          pedidoId, tipo: TipoNotificacion.PRODUCCION_FINALIZADA,
          mensaje: entrega ? `Producción del pedido ${pedidoActual!.codigo} finalizada. Revisa los datos y coordina la entrega.` : `Producción del pedido ${pedidoActual!.codigo} finalizada. Registra los datos de entrega.`,
          entidad: 'Pedido', entidadId: pedidoId, autorId: actor.id,
        });
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.obtener(pedidoId);
  }
}
