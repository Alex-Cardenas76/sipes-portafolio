import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AreaAcuse, CanalCierre, EstadoBloque, RolUsuario, TipoBloque, TipoNotificacion } from '@prisma/client';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { transaccionConPedidoBloqueado, traducirErrorDeRegla } from '../../../core/utils/transaccion-pedido';
import { AcusarReciboDto } from './dto/acusar-recibo.dto';
import { ReabrirBloqueDto } from './dto/reabrir-bloque.dto';
import { compararSnapshots } from './comparar-snapshots';
import { ContenidoSnapshotsService } from '../../2-operacion-prendas/contenido-snapshots/contenido-snapshots.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { MinimosListaService } from './minimos-lista.service';
import { CostosService } from '../comercial/costos/costos.service';

export interface ActorBloque {
  id: string;
  rol: RolUsuario;
}

const AREAS: AreaAcuse[] = [AreaAcuse.DISENO];

@Injectable()
export class BloqueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: ContenidoSnapshotsService,
    private readonly auditoria: AuditoriaService,
    private readonly notificaciones: NotificacionesService,
    private readonly minimos: MinimosListaService,
    private readonly costos: CostosService,
  ) {}

  private exigirBloqueCerrable(tipo: TipoBloque) {
    if (tipo === TipoBloque.COMERCIAL) {
      throw new BadRequestException('Comercial se cierra automáticamente; no admite cierre manual.');
    }
  }

  private async exigirPedido(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado: ' + pedidoId);
  }

  async getBloques(pedidoId: string) {
    await this.exigirPedido(pedidoId);

    return this.prisma.bloquePedido.findMany({
      where: { pedidoId },
      include: {
        cerradoPorUsuario: { select: { id: true, nombre: true, rol: true } },
        reabiertoPor: { select: { id: true, nombre: true, rol: true } },
        versiones: {
          orderBy: { numero: 'desc' },
          take: 5,
          select: {
            id: true,
            numero: true,
            canalCierre: true,
            cerradoEn: true,
            motivoCierre: true,
            acuses: { select: { area: true, usuarioId: true, acusadoEn: true } },
          },
        },
      },
      orderBy: { tipo: 'asc' },
    });
  }

  async cerrarBloque(pedidoId: string, tipo: TipoBloque, actor: ActorBloque, motivo?: string) {
    this.exigirBloqueCerrable(tipo);
    return this.cerrar(pedidoId, tipo, CanalCierre.RECEPCIONISTA, { usuarioId: actor.id, enlaceId: null }, motivo);
  }

  cerrarListaPorEnlace(pedidoId: string, enlaceId: string) {
    return this.cerrar(pedidoId, TipoBloque.LISTA, CanalCierre.CLIENTE_ENLACE, { usuarioId: null, enlaceId }, undefined);
  }

  private async cerrar(
    pedidoId: string,
    tipo: TipoBloque,
    canal: CanalCierre,
    actor: { usuarioId: string | null; enlaceId: string | null },
    motivo?: string,
  ) {
    await this.exigirPedido(pedidoId);

    try {
      const versionId = await transaccionConPedidoBloqueado(
        this.prisma,
        pedidoId,
        async (tx) => {
          if (tipo === TipoBloque.LISTA) await this.minimos.exigir(tx, pedidoId);
          const contenido =
            tipo === TipoBloque.DISENO
              ? await this.snapshots.diseno(tx, pedidoId)
              : await this.snapshots.lista(tx, pedidoId);

          const filas = await tx.$queryRaw<{ versionId: string }[]>`
            SELECT sipes_cerrar_bloque(
              ${pedidoId},
              ${tipo}::"TipoBloque",
              ${canal}::"CanalCierre",
              ${actor.usuarioId},
              ${actor.enlaceId},
              ${JSON.stringify(contenido)}::jsonb,
              ${motivo?.trim() || null}
            ) AS "versionId"`;
          const bloque = await tx.bloquePedido.findUnique({
            where: { pedidoId_tipo: { pedidoId, tipo } },
            select: { id: true, requiereAcuseDiseno: true },
          });
          const actorCambio = actor.enlaceId ? { enlaceId: actor.enlaceId } : { usuarioId: actor.usuarioId! };
          await this.auditoria.registrarCampo(
            tx,
            { pedidoId, actor: actorCambio, motivo },
            'BloquePedido',
            bloque!.id,
            'estado',
            EstadoBloque.ABIERTO,
            EstadoBloque.CERRADO,
          );
          if (bloque?.requiereAcuseDiseno) {
            await this.notificaciones.notificar(tx, {
              pedidoId,
              tipo: TipoNotificacion.BLOQUE_REABIERTO,
              mensaje: `Se cerró ${tipo} con cambios. Revisa y acusa recibo de la versión vigente.`,
              entidad: 'VersionBloque',
              entidadId: filas[0].versionId,
              autorId: actor.usuarioId ?? undefined,
            });
          }
          return filas[0].versionId;
        },
        { timeout: 30_000 },
      );
      await this.costos.calcularTrasCierre(pedidoId, actor.enlaceId ? { enlaceId: actor.enlaceId } : { usuarioId: actor.usuarioId! });
      return { versionId, bloques: await this.getBloques(pedidoId) };
    } catch (error) {
      traducirErrorDeRegla(error);
    }
  }

  async reabrirBloque(pedidoId: string, tipo: TipoBloque, dto: ReabrirBloqueDto, actor: ActorBloque) {
    this.exigirBloqueCerrable(tipo);
    await this.exigirPedido(pedidoId);

    try {
      await transaccionConPedidoBloqueado(this.prisma, pedidoId, async (tx) => {
        const estadoPedidoAntes = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true, codigo: true } });
        await tx.$executeRaw`SELECT sipes_reabrir_bloque(
          ${pedidoId}, ${tipo}::"TipoBloque", ${actor.id}, ${dto.motivoReapertura}
        )`;
        const contexto = { pedidoId, actor: { usuarioId: actor.id }, motivo: dto.motivoReapertura };
        const bloque = await tx.bloquePedido.findUnique({
          where: { pedidoId_tipo: { pedidoId, tipo } },
          select: { id: true, requiereAcuseDiseno: true },
        });
        await this.auditoria.registrarCampo(tx, contexto, 'BloquePedido', bloque!.id, 'estado', EstadoBloque.CERRADO, EstadoBloque.ABIERTO);
        const estadoPedidoDespues = await tx.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
        if (estadoPedidoAntes && estadoPedidoDespues && estadoPedidoAntes.estado !== estadoPedidoDespues.estado) {
          await this.auditoria.registrarCampo(tx, contexto, 'Pedido', pedidoId, 'estado', estadoPedidoAntes.estado, estadoPedidoDespues.estado);
        }
        if (bloque?.requiereAcuseDiseno) await this.notificaciones.notificar(tx, {
          pedidoId,
          tipo: TipoNotificacion.BLOQUE_REABIERTO,
          mensaje: `Se reabrió ${tipo} del pedido ${estadoPedidoAntes?.codigo}: ${dto.motivoReapertura}`,
          entidad: 'BloquePedido',
          entidadId: bloque!.id,
          autorId: actor.id,
        });
      });
    } catch (error) {
      traducirErrorDeRegla(error);
    }
    return this.getBloques(pedidoId);
  }

  private resolverArea(actor: ActorBloque, dto?: AcusarReciboDto): AreaAcuse {
    if (actor.rol === RolUsuario.DISENO) return AreaAcuse.DISENO;
    if (actor.rol === RolUsuario.ADMINISTRADOR) {
      if (!dto?.area) throw new BadRequestException('El administrador debe indicar el área que acusa recibo.');
      if (dto.area !== AreaAcuse.DISENO) throw new BadRequestException('Solo Diseño debe acusar estos cambios.');
      return dto.area;
    }
    throw new ForbiddenException('Solo Diseño o Administración pueden acusar estos cambios.');
  }

  async acusarReciboVersion(pedidoId: string, versionId: string, actor: ActorBloque, dto?: AcusarReciboDto) {
    const area = this.resolverArea(actor, dto);

    const version = await this.prisma.versionBloque.findUnique({
      where: { id: versionId },
      include: {
        bloque: { include: { versiones: { orderBy: { numero: 'desc' }, take: 1, select: { id: true } } } },
        acuses: { where: { area } },
      },
    });
    if (!version) throw new NotFoundException('Versión de bloque no encontrada: ' + versionId);
    if (version.bloque.pedidoId !== pedidoId) {
      throw new BadRequestException('La versión no pertenece al pedido indicado.');
    }
    if (!version.requiereAcuseDiseno) {
      throw new BadRequestException('Esta versión no requiere acuse de Diseño.');
    }
    if (version.bloque.estado !== EstadoBloque.CERRADO || version.bloque.versiones[0].id !== version.id) {
      throw new BadRequestException('Solo se acusa recibo de la versión vigente de un bloque cerrado.');
    }
    if (version.acuses.length > 0) {
      return { yaAcusado: true, area, acuse: version.acuses[0] };
    }

    const acuse = await this.prisma.acuseVersionBloque.create({
      data: { versionBloqueId: versionId, area, usuarioId: actor.id },
    });
    return { yaAcusado: false, area, acuse };
  }

  async listarVersionesPendientesAcuse(pedidoId: string) {
    await this.exigirPedido(pedidoId);

    const bloques = await this.prisma.bloquePedido.findMany({
      where: { pedidoId, estado: EstadoBloque.CERRADO },
      include: {
        versiones: {
          orderBy: { numero: 'desc' },
          take: 1,
          include: { acuses: { select: { area: true, usuarioId: true, acusadoEn: true } } },
        },
      },
    });

    const versiones = bloques
      .map((bloque) => ({ bloque, version: bloque.versiones[0] }))
      .filter(({ version }) => version && version.requiereAcuseDiseno)
      .map(({ bloque, version }) => ({
        id: version.id,
        bloqueId: bloque.id,
        tipoBloque: bloque.tipo,
        numero: version.numero,
        motivoReapertura: bloque.motivoReapertura,
        cerradoEn: version.cerradoEn,
        acuses: version.acuses,
        areasPendientes: AREAS.filter((area) => !version.acuses.some((acuse) => acuse.area === area)),
      }))
      .filter((version) => version.areasPendientes.length > 0);

    const partesEnTaller = await this.prisma.nestingParte.count({ where: { pedidoId } });

    return { pedidoId, alertaTallerActiva: partesEnTaller > 0, totalPendientes: versiones.length, versiones };
  }

  async compararVersiones(pedidoId: string, tipo: TipoBloque, desde: number, hasta: number) {
    await this.exigirPedido(pedidoId);

    const versiones = await this.prisma.versionBloque.findMany({
      where: { bloque: { pedidoId, tipo }, numero: { in: [desde, hasta] } },
      select: { numero: true, contenido: true },
    });
    const anterior = versiones.find((version) => version.numero === desde);
    const actual = versiones.find((version) => version.numero === hasta);
    if (!anterior || !actual) {
      throw new NotFoundException('Alguna de las versiones indicadas no existe para ese bloque.');
    }

    return { tipo, desde, hasta, ...compararSnapshots(anterior.contenido, actual.contenido) };
  }
}
