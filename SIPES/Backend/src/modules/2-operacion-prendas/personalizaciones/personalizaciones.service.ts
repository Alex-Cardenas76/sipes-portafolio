import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ActorLista } from '../excepciones/excepciones.service';
import { CreatePersonalizacionDto } from './dto/create-personalizacion.dto';
import { AplicarPersonalizacionGrupoDto } from './dto/aplicar-personalizacion-grupo.dto';
import { ActualizarPersonalizacionDto } from './dto/actualizar-personalizacion.dto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

@Injectable()
export class PersonalizacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async crear(dto: CreatePersonalizacionDto, actor: ActorLista) {
    const prenda = await this.prisma.prenda.findUnique({
      where: { id: dto.prendaId },
      select: { id: true, tipoProductoId: true, grupo: { select: { pedidoId: true } } },
    });
    if (!prenda) throw new NotFoundException('Prenda no encontrada.');
    if (!dto.contenido.trim()) throw new BadRequestException('El contenido no puede estar vacío.');
    const ubicacion = await this.prisma.ubicacionTipoProducto.findUnique({
      where: { ubicacionId_tipoProductoId: { ubicacionId: dto.ubicacionId, tipoProductoId: prenda.tipoProductoId } },
      select: { ubicacionId: true },
    });
    if (!ubicacion) throw new BadRequestException('La ubicación no es compatible con el producto.');
    if (actor.enlaceId) {
      const enlace = await this.prisma.enlaceClientePedido.findFirst({
        where: { id: actor.enlaceId, pedidoId: prenda.grupo.pedidoId, revocadoEn: null, expiraEn: { gt: new Date() } },
        select: { id: true },
      });
      if (!enlace) throw new BadRequestException('Enlace inválido para esta prenda.');
    }
    try {
      return await this.auditoria.transaccion(prenda.grupo.pedidoId, actor, async (tx) => {
        return tx.personalizacion.create({
          data: {
            prendaId: dto.prendaId,
            ubicacionId: dto.ubicacionId,
            contenido: dto.contenido,
            creadoPorUsuarioId: actor.usuarioId ?? null,
            creadoPorEnlaceId: actor.enlaceId ?? null,
          },
          include: { ubicacion: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('La prenda ya tiene una personalización en esta ubicación.');
      }
      throw error;
    }
  }

  async aplicarAGrupo(grupoId: string, dto: AplicarPersonalizacionGrupoDto, actor: ActorCambio) {
    const contenido = dto.contenido.trim();
    if (!contenido) throw new BadRequestException('El contenido no puede estar vacío.');
    const grupo = await this.prisma.grupo.findUnique({
      where: { id: grupoId },
      select: { id: true, pedidoId: true, tipoProductoId: true, productosPermitidosIds: true },
    });
    if (!grupo) throw new NotFoundException('Grupo no encontrado.');
    const mixto = Boolean(grupo.productosPermitidosIds?.length);
    if (!mixto) {
      const ubicacion = await this.prisma.ubicacionTipoProducto.findUnique({
        where: { ubicacionId_tipoProductoId: { ubicacionId: dto.ubicacionId, tipoProductoId: grupo.tipoProductoId } },
        select: { ubicacionId: true },
      });
      if (!ubicacion) throw new BadRequestException('La ubicación no es compatible con el producto del grupo.');
    }

    const resultado = await this.auditoria.transaccion(grupo.pedidoId, actor, async (tx) => {
      const prendas = await tx.prenda.findMany({
        where: { grupoId, ...(dto.disenoId ? { disenoId: dto.disenoId } : {}) },
        select: { id: true, tipoProductoId: true, personalizaciones: { where: { ubicacionId: dto.ubicacionId }, select: { id: true, contenido: true } } },
        orderBy: { id: 'asc' },
      });
      if (!prendas.length) throw new BadRequestException('No hay prendas que coincidan en el grupo.');
      const compatibles = mixto ? new Set((await tx.ubicacionTipoProducto.findMany({
        where: { ubicacionId: dto.ubicacionId, tipoProductoId: { in: [...new Set(prendas.map((prenda) => prenda.tipoProductoId))] } },
        select: { tipoProductoId: true },
      })).map(({ tipoProductoId }) => tipoProductoId)) : null;
      if (compatibles?.size === 0) throw new BadRequestException('La ubicación no es compatible con ninguna de las prendas seleccionadas.');
      let creadas = 0;
      let actualizadas = 0;
      let omitidas = 0;
      for (const prenda of prendas) {
        if (compatibles && !compatibles.has(prenda.tipoProductoId)) {
          omitidas++;
          continue;
        }
        const existente = prenda.personalizaciones[0];
        if (!existente) {
          await tx.personalizacion.create({
            data: {
              prendaId: prenda.id,
              ubicacionId: dto.ubicacionId,
              contenido,
              creadoPorUsuarioId: actor.usuarioId ?? null,
              creadoPorEnlaceId: actor.enlaceId ?? null,
            },
          });
          creadas++;
        } else if (dto.reemplazar && existente.contenido !== contenido) {
          await tx.personalizacion.update({ where: { id: existente.id }, data: { contenido } });
          actualizadas++;
        } else {
          omitidas++;
        }
      }
      return { grupoId, ubicacionId: dto.ubicacionId, creadas, actualizadas, omitidas };
    });
    return resultado;
  }

  async eliminar(id: string, actor: ActorCambio) {
    const existe = await this.prisma.personalizacion.findUnique({
      where: { id },
      select: { id: true, prenda: { select: { grupo: { select: { pedidoId: true } } } } },
    });
    if (!existe) throw new NotFoundException('Personalización no encontrada.');
    await this.auditoria.transaccion(existe.prenda.grupo.pedidoId, actor, async (tx) => {
      await tx.personalizacion.delete({ where: { id } });
    });
    return { id, eliminado: true };
  }

  async actualizar(id: string, dto: ActualizarPersonalizacionDto, actor: ActorCambio) {
    if (dto.ubicacionId === undefined && dto.contenido === undefined) {
      throw new BadRequestException('Indique al menos un campo para actualizar.');
    }
    const actual = await this.prisma.personalizacion.findUnique({
      where: { id },
      select: {
        prenda: {
          select: { tipoProductoId: true, grupo: { select: { pedidoId: true } } },
        },
      },
    });
    if (!actual) throw new NotFoundException('Personalización no encontrada.');
    if (dto.contenido !== undefined && !dto.contenido.trim()) {
      throw new BadRequestException('El contenido no puede estar vacío.');
    }
    if (dto.ubicacionId !== undefined) {
      const ubicacion = await this.prisma.ubicacionTipoProducto.findUnique({
        where: { ubicacionId_tipoProductoId: {
          ubicacionId: dto.ubicacionId, tipoProductoId: actual.prenda.tipoProductoId,
        } },
        select: { ubicacionId: true },
      });
      if (!ubicacion) throw new BadRequestException('La ubicación no es compatible con el producto.');
    }
    try {
      return await this.auditoria.transaccion(actual.prenda.grupo.pedidoId, actor, async (tx) => {
        return tx.personalizacion.update({
          where: { id },
          data: {
            ...(dto.ubicacionId !== undefined ? { ubicacionId: dto.ubicacionId } : {}),
            ...(dto.contenido !== undefined ? { contenido: dto.contenido } : {}),
          },
          include: { ubicacion: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('La prenda ya tiene una personalización en esta ubicación.');
      }
      throw error;
    }
  }

}
