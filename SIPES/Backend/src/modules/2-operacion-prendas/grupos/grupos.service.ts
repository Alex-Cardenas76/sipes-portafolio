import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { CreateGrupoDto } from './dto/create-grupo.dto';
import { UpdateGrupoDto } from './dto/update-grupo.dto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { esViolacionUnica } from '../../../core/utils/errores-prisma';
import { CODIGO_ATRIBUTO_CORTE } from '../../../core/utils/reglas-comerciales';

const detalleGrupo = Prisma.validator<Prisma.GrupoInclude>()({
  tipoProducto: true,
  corteValor: { select: { codigo: true, etiqueta: true } },
  participantes: {
    orderBy: { creadoEn: 'asc' },
    include: {
      prendas: {
        orderBy: { creadoEn: 'asc' },
        include: {
          talla: true,
          tallaShort: true,
          diseno: true,
          excepciones: { include: { atributo: true, valor: true } },
          personalizaciones: { include: { ubicacion: true } },
        },
      },
    },
  },
  _count: { select: { prendas: true, participantes: true } },
});

@Injectable()
export class GruposService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async exigirCorte(corteValorId: string) {
    const valor = await this.prisma.valorAtributo.findUnique({
      where: { id: corteValorId },
      select: { activo: true, atributo: { select: { codigo: true } } },
    });
    if (!valor || valor.atributo.codigo !== CODIGO_ATRIBUTO_CORTE) throw new BadRequestException('El corte indicado no existe en el catálogo.');
    if (!valor.activo) throw new BadRequestException('El corte indicado está inactivo.');
  }

  async crear(pedidoId: string, dto: CreateGrupoDto, actor: ActorCambio) {
    const nombre = sanitizarTexto(dto.nombre)?.trim();
    if (!nombre) throw new BadRequestException('El nombre del grupo no puede quedar vacío.');
    const [pedido, producto] = await Promise.all([
      this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true } }),
      this.prisma.tipoProducto.findFirst({
        where: { id: dto.tipoProductoId, activo: true },
        select: { id: true },
      }),
    ]);
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (!producto) throw new NotFoundException('Tipo de producto activo no encontrado.');
    const permitidos = dto.productosPermitidosIds ?? [];
    if (permitidos.length) {
      if (!permitidos.includes(producto.id)) throw new BadRequestException('El producto base debe estar en la lista de permitidos.');
      const activos = await this.prisma.tipoProducto.count({ where: { id: { in: permitidos }, activo: true } });
      if (activos !== permitidos.length) throw new BadRequestException('Selecciona productos activos y diferentes del catálogo.');
    }
    if (dto.corteValorId !== null) await this.exigirCorte(dto.corteValorId);

    try {
      return await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        return tx.grupo.create({
          data: {
            pedidoId,
            nombre,
            tipoProductoId: dto.tipoProductoId,
            ...(permitidos.length ? { productosPermitidosIds: permitidos } : {}),
            corteValorId: dto.corteValorId,
            cantidadContratada: dto.cantidadContratada,
            ...(dto.politicaNumeracion !== undefined
              ? { politicaNumeracion: dto.politicaNumeracion }
              : {}),
            observaciones: sanitizarTexto(dto.observaciones),
            justificacionDiferenciaCantidad: sanitizarTexto(dto.justificacionDiferenciaCantidad),
          },
          include: detalleGrupo,
        });
      });
    } catch (error: unknown) {
      if (esViolacionUnica(error)) {
        throw new ConflictException('Ya existe un grupo con ese nombre en el pedido.');
      }
      throw error;
    }
  }

  async listarPorPedido(pedidoId: string) {
    const existe = await this.prisma.pedido.findUnique({
      where: { id: pedidoId },
      select: { id: true },
    });
    if (!existe) throw new NotFoundException('Pedido no encontrado.');

    return this.prisma.grupo.findMany({
      where: { pedidoId },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      include: detalleGrupo,
    });
  }

  async obtener(id: string) {
    const grupo = await this.prisma.grupo.findUnique({
      where: { id },
      include: detalleGrupo,
    });
    if (!grupo) throw new NotFoundException('Grupo no encontrado.');
    return grupo;
  }

  async actualizar(id: string, dto: UpdateGrupoDto, actor: ActorCambio) {
    const nombre = dto.nombre === undefined ? undefined : sanitizarTexto(dto.nombre)?.trim();
    if (nombre === '') throw new BadRequestException('El nombre del grupo no puede quedar vacío.');
    const grupo = await this.prisma.grupo.findUnique({
      where: { id },
      select: { pedidoId: true },
    });
    if (!grupo) throw new NotFoundException('Grupo no encontrado.');
    if (dto.corteValorId != null) await this.exigirCorte(dto.corteValorId);
    try {
      return await this.auditoria.transaccion(grupo.pedidoId, actor, async (tx) => {
        return tx.grupo.update({
          where: { id },
          data: {
            ...(nombre !== undefined ? { nombre } : {}),
            ...(dto.corteValorId !== undefined ? { corteValorId: dto.corteValorId } : {}),
            ...(dto.cantidadContratada !== undefined
              ? { cantidadContratada: dto.cantidadContratada }
              : {}),
            ...(dto.politicaNumeracion !== undefined
              ? { politicaNumeracion: dto.politicaNumeracion }
              : {}),
            ...(dto.observaciones !== undefined
              ? { observaciones: sanitizarTexto(dto.observaciones) }
              : {}),
            ...(dto.justificacionDiferenciaCantidad !== undefined
              ? {
                  justificacionDiferenciaCantidad: sanitizarTexto(
                    dto.justificacionDiferenciaCantidad,
                  ),
                }
              : {}),
          },
          include: detalleGrupo,
        });
      });
    } catch (error: unknown) {
      if (esViolacionUnica(error)) {
        throw new ConflictException('Ya existe un grupo con ese nombre en el pedido.');
      }
      throw error;
    }
  }

  async eliminar(id: string, actor: ActorCambio) {
    const grupo = await this.prisma.grupo.findUnique({
      where: { id },
      select: { id: true, pedidoId: true },
    });
    if (!grupo) throw new NotFoundException('Grupo no encontrado.');
    await this.auditoria.transaccion(grupo.pedidoId, actor, async (tx) => {
      await tx.grupo.delete({ where: { id } });
    });
    return { id: grupo.id, eliminado: true };
  }
}
