import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { valorBaseExcepcion } from './valor-base-excepcion';
import { CreateExcepcionDto } from './dto/create-excepcion.dto';
import { ActualizarExcepcionDto } from './dto/actualizar-excepcion.dto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

export type ActorLista = ActorCambio;

@Injectable()
export class ExcepcionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async crear(dto: CreateExcepcionDto, actor: ActorLista) {
    const prenda = await this.prisma.prenda.findUnique({
      where: { id: dto.prendaId },
      select: { id: true, disenoId: true, grupoId: true, grupo: { select: { pedidoId: true } } },
    });
    if (!prenda) throw new NotFoundException('Prenda no encontrada.');
    if (!prenda.disenoId) throw new BadRequestException('La prenda necesita un diseño antes de registrar excepciones.');
    const base = await valorBaseExcepcion(this.prisma, prenda, dto.atributoId);
    if (!base) throw new BadRequestException('El atributo no está configurado en el diseño de la prenda.');
    if (base === dto.valorAtributoId) {
      throw new BadRequestException('Una excepción debe diferir de la configuración del diseño.');
    }
    if ('enlaceId' in actor && actor.enlaceId) {
      const enlace = await this.prisma.enlaceClientePedido.findFirst({
        where: { id: actor.enlaceId, pedidoId: prenda.grupo.pedidoId, revocadoEn: null, expiraEn: { gt: new Date() } },
        select: { id: true },
      });
      if (!enlace) throw new BadRequestException('Enlace inválido para esta prenda.');
    }
    try {
      return await this.auditoria.transaccion(prenda.grupo.pedidoId, actor, async (tx) => {
        return tx.excepcionPrenda.create({
          data: {
            prendaId: dto.prendaId,
            atributoId: dto.atributoId,
            valorAtributoId: dto.valorAtributoId,
            motivo: sanitizarTexto(dto.motivo),
            creadoPorUsuarioId: actor.usuarioId ?? null,
            creadoPorEnlaceId: actor.enlaceId ?? null,
          },
          include: { atributo: true, valor: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('La prenda ya tiene una excepción para este atributo.');
      }
      throw error;
    }
  }

  async eliminar(id: string, actor: ActorCambio) {
    const existe = await this.prisma.excepcionPrenda.findUnique({
      where: { id },
      select: { id: true, prenda: { select: { grupo: { select: { pedidoId: true } } } } },
    });
    if (!existe) throw new NotFoundException('Excepción no encontrada.');
    await this.auditoria.transaccion(existe.prenda.grupo.pedidoId, actor, async (tx) => {
      await tx.excepcionPrenda.delete({ where: { id } });
    });
    return { id, eliminado: true };
  }

  async actualizar(id: string, dto: ActualizarExcepcionDto, actor: ActorCambio) {
    if (dto.valorAtributoId === undefined && dto.motivo === undefined) {
      throw new BadRequestException('Indique al menos un campo para actualizar.');
    }
    const actual = await this.prisma.excepcionPrenda.findUnique({
      where: { id },
      select: {
        atributoId: true,
        prenda: { select: { disenoId: true, grupoId: true, grupo: { select: { pedidoId: true } } } },
      },
    });
    if (!actual) throw new NotFoundException('Excepción no encontrada.');
    if (dto.valorAtributoId !== undefined) {
      if (!actual.prenda.disenoId) throw new BadRequestException('La prenda no tiene diseño.');
      const base = await valorBaseExcepcion(this.prisma, actual.prenda, actual.atributoId);
      if (!base || base === dto.valorAtributoId) {
        throw new BadRequestException('La excepción debe diferir de la configuración del diseño.');
      }
      const valor = await this.prisma.valorAtributo.findFirst({
        where: { id: dto.valorAtributoId, atributoId: actual.atributoId, activo: true }, select: { id: true },
      });
      if (!valor) throw new BadRequestException('Valor incompatible con el atributo.');
    }
    return this.auditoria.transaccion(actual.prenda.grupo.pedidoId, actor, async (tx) => {
      return tx.excepcionPrenda.update({
        where: { id },
        data: {
          ...(dto.valorAtributoId !== undefined ? { valorAtributoId: dto.valorAtributoId } : {}),
          ...(dto.motivo !== undefined ? { motivo: sanitizarTexto(dto.motivo) } : {}),
        },
        include: { atributo: true, valor: true },
      });
    });
  }

  async resumenPorPedido(pedidoId: string) {
    return this.prisma.excepcionPrenda.findMany({
      where: { prenda: { grupo: { pedidoId } } },
      include: { atributo: true, valor: true, prenda: { select: { id: true, grupoId: true, participanteId: true } } },
      orderBy: [{ atributoId: 'asc' }, { id: 'asc' }],
    });
  }
}
