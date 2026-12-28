import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPedido, Prisma, RolUsuario, TipoNotificacion } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';

const ESTADOS_SIN_ENLACE: EstadoPedido[] = ['EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO'];

const DESTINATARIOS: Record<TipoNotificacion, RolUsuario[]> = {
  PREPARACION_LISTA_DISENO: [RolUsuario.DISENO],
  PREPARACION_PARA_REVISION: [RolUsuario.RECEPCIONISTA],
  PREPARACION_OBSERVADA: [RolUsuario.DISENO],
  PREPARACION_APROBADA: [RolUsuario.DISENO],
  PRODUCCION_FINALIZADA: [RolUsuario.RECEPCIONISTA],
  RECOJO_ENTREGADO: [RolUsuario.RECEPCIONISTA],
  BLOQUE_REABIERTO: [RolUsuario.DISENO],
  ENLACE_EXPIRADO: [RolUsuario.RECEPCIONISTA],
  PEDIDO_CANCELADO: [RolUsuario.DISENO, RolUsuario.OPERARIO_PRODUCCION],
};

export interface NuevaNotificacion {
  pedidoId: string;
  tipo: TipoNotificacion;
  mensaje: string;
  entidad?: string;
  entidadId?: string;
  autorId?: string;
}

type Cliente = PrismaService | Prisma.TransactionClient;

@Injectable()
export class NotificacionesService {
  constructor(private readonly prisma: PrismaService, private readonly auditoria: AuditoriaService) {}

  async notificar(cliente: Cliente, datos: NuevaNotificacion) {
    const roles = DESTINATARIOS[datos.tipo];
    const pedido = await cliente.pedido.findUnique({
      where: { id: datos.pedidoId },
      select: { responsableInternoId: true, disenadorId: true, coDisenadorId: true },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    const disenadores = [pedido.disenadorId, pedido.coDisenadorId].filter((id): id is string => !!id);
    if ((datos.tipo === TipoNotificacion.PREPARACION_LISTA_DISENO || datos.tipo === TipoNotificacion.PREPARACION_APROBADA) && !disenadores.length) return { creadas: 0 };
    const condiciones: Prisma.UsuarioWhereInput[] = [];
    if (roles.includes(RolUsuario.RECEPCIONISTA)) {
      condiciones.push({ rol: RolUsuario.RECEPCIONISTA, id: pedido.responsableInternoId });
    }
    if (roles.includes(RolUsuario.DISENO)) {
      condiciones.push({ rol: RolUsuario.DISENO, ...(disenadores.length ? { id: { in: disenadores } } : {}) });
    }
    if (roles.includes(RolUsuario.OPERARIO_PRODUCCION)) {
      condiciones.push({ rol: RolUsuario.OPERARIO_PRODUCCION });
    }
    const destinatarios = await cliente.usuario.findMany({
      where: {
        activo: true,
        rol: { in: roles },
        OR: condiciones,
        id: datos.autorId ? { not: datos.autorId } : undefined,
      },
      select: { id: true },
    });
    if (!destinatarios.length) return { creadas: 0 };
    const resultado = await cliente.notificacion.createMany({
      data: destinatarios.map((destinatario) => ({
        pedidoId: datos.pedidoId,
        destinatarioId: destinatario.id,
        tipo: datos.tipo,
        entidad: datos.entidad ?? null,
        entidadId: datos.entidadId ?? null,
        mensaje: datos.mensaje,
      })),
    });
    return { creadas: resultado.count };
  }

  async notificarEnlacesExpirados() {
    const ahora = new Date();
    const vencidos = await this.prisma.enlaceClientePedido.findMany({
      where: { revocadoEn: null, expiraEn: { lte: ahora }, pedido: { estado: { notIn: ESTADOS_SIN_ENLACE } } },
      select: { id: true, pedidoId: true, pedido: { select: { codigo: true, responsableInternoId: true } } },
    });
    if (!vencidos.length) return { creadas: 0 };
    const yaAvisados = await this.prisma.notificacion.findMany({
      where: { tipo: TipoNotificacion.ENLACE_EXPIRADO, entidad: 'EnlaceClientePedido', entidadId: { in: vencidos.map((enlace) => enlace.id) } },
      select: { entidadId: true, destinatarioId: true },
    });
    const avisados = new Set(yaAvisados.map((aviso) => `${aviso.entidadId}:${aviso.destinatarioId}`));
    let creadas = 0;
    for (const enlace of vencidos.filter((vencido) => !avisados.has(`${vencido.id}:${vencido.pedido.responsableInternoId}`))) {
      const resultado = await this.notificar(this.prisma, {
        pedidoId: enlace.pedidoId,
        tipo: TipoNotificacion.ENLACE_EXPIRADO,
        mensaje: `El enlace del cliente del pedido ${enlace.pedido.codigo} expiró sin confirmar la Lista.`,
        entidad: 'EnlaceClientePedido',
        entidadId: enlace.id,
      });
      creadas += resultado.creadas;
    }
    return { creadas };
  }

  private avisosVisibles(usuarioId: string, rol?: RolUsuario, pedidoId?: string): Prisma.NotificacionWhereInput {
    return {
      destinatarioId: usuarioId,
      ...(pedidoId !== undefined ? { pedidoId } : {}),
      ...(rol === RolUsuario.RECEPCIONISTA ? { pedido: { responsableInternoId: usuarioId } } : {}),
      ...(rol === RolUsuario.DISENO ? { pedido: { OR: [{ disenadorId: usuarioId }, { coDisenadorId: usuarioId }, { disenadorId: null, coDisenadorId: null }] } } : {}),
    };
  }

  async listar(usuarioId: string, rol: RolUsuario, soloNoLeidas: boolean, pedidoId?: string) {
    if (rol === RolUsuario.RECEPCIONISTA) await this.notificarEnlacesExpirados();
    return this.prisma.notificacion.findMany({
      where: {
        ...this.avisosVisibles(usuarioId, rol, pedidoId),
        ...(soloNoLeidas ? { leidaEn: null } : {}),
      },
      orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
      take: 200,
      include: { pedido: { select: { id: true, codigo: true } } },
    });
  }

  async preparacionesDisponibles() {
    return this.prisma.pedido.findMany({
      where: { estado: EstadoPedido.EN_DISENO, disenadorId: null },
      select: { id: true, codigo: true, nombreProyecto: true, fechaCompromiso: true },
      orderBy: [{ fechaCompromiso: 'asc' }, { codigo: 'asc' }],
      take: 200,
    });
  }

  async tomarPreparacion(pedidoId: string, usuarioId: string) {
    await this.auditoria.transaccion(pedidoId, { usuarioId }, async (tx) => {
      const pedido = await tx.pedido.findUnique({
        where: { id: pedidoId },
        select: { estado: true, disenadorId: true },
      });
      if (!pedido) throw new NotFoundException('Pedido no encontrado.');
      if (pedido.estado !== EstadoPedido.EN_DISENO) throw new ConflictException('El pedido ya no está disponible para preparación.');
      if (pedido.disenadorId) throw new ConflictException('Esta preparación ya fue asignada a otra persona.');
      await tx.pedido.update({ where: { id: pedidoId }, data: { disenadorId: usuarioId } });
    });
    return { pedidoId };
  }
  async marcarLeida(id: string, usuarioId: string, rol?: RolUsuario, pedidoId?: string) {
    const where = { ...this.avisosVisibles(usuarioId, pedidoId !== undefined ? rol : undefined, pedidoId), id };
    const notificacion = await this.prisma.notificacion.findFirst({ where, select: { id: true } });
    if (!notificacion) throw new NotFoundException('Notificación no encontrada.');
    return this.prisma.notificacion.update({
      where,
      data: { leidaEn: new Date() },
      include: { pedido: { select: { id: true, codigo: true } } },
    });
  }

  async marcarTodasLeidas(usuarioId: string, rol?: RolUsuario, pedidoId?: string) {
    const resultado = await this.prisma.notificacion.updateMany({
      where: { ...this.avisosVisibles(usuarioId, pedidoId !== undefined ? rol : undefined, pedidoId), leidaEn: null },
      data: { leidaEn: new Date() },
    });
    return { marcadas: resultado.count };
  }
}
