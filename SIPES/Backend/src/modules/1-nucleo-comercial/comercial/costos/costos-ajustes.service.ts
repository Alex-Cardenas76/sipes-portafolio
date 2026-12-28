import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrigenItemCosto, Prisma } from '@prisma/client';
import { PrismaService } from '../../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../../core/utils/sanitizar-texto';
import { ActorCambio, AuditoriaService } from '../../../5-auditoria/auditoria/auditoria.service';
import { subtotalDeItem } from './costos-calculo';
import { cargarCostos, CostosConDetalle, exigirBorrador, recalcularTotales } from './costos-comun';
import { AgregarAjusteCostosDto, EditarItemCostosDto, MotivoCostosDto } from './dto/costos.dto';

const Decimal = Prisma.Decimal;

function textoLimpio(valor: string | undefined) {
  return sanitizarTexto(valor)?.trim() || null;
}

@Injectable()
export class CostosAjustesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async agregar(costosId: string, dto: AgregarAjusteCostosDto, actor: ActorCambio) {
    const costos = await cargarCostos(this.prisma, costosId);
    exigirBorrador(costos, 'agregar un ajuste a');
    const descripcion = textoLimpio(dto.descripcion);
    const motivo = textoLimpio(dto.motivo);
    if (!descripcion || !motivo) throw new BadRequestException('Indique la descripción y el motivo del ajuste.');
    const precioUnitario = new Decimal(dto.precioUnitario);
    const orden = costos.items.reduce((mayor, item) => Math.max(mayor, item.orden), -1) + 1;

    await this.auditoria.transaccion(
      costos.pedidoId,
      actor,
      async (tx) => {
        await tx.costosPedidoItem.create({
          data: {
            costosId,
            origen: OrigenItemCosto.AJUSTE,
            tipo: dto.tipo,
            claveConcepto: `AJUSTE|${randomUUID()}`,
            descripcion,
            cantidad: dto.cantidad,
            precioUnitario,
            subtotal: subtotalDeItem(dto.tipo, dto.cantidad, precioUnitario),
            orden,
            motivo,
            modificadoPorId: actor.usuarioId,
            modificadoEn: new Date(),
          },
        });
        await recalcularTotales(tx, costosId);
      },
      motivo,
    );
    return cargarCostos(this.prisma, costosId);
  }

  async editar(costosId: string, itemId: string, dto: EditarItemCostosDto, actor: ActorCambio) {
    const costos = await cargarCostos(this.prisma, costosId);
    exigirBorrador(costos, 'editar un ítem de');
    const item = this.buscarItem(costos, itemId);
    const esAjuste = item.origen === OrigenItemCosto.AJUSTE;
    if (Object.values(dto).every((valor) => valor === undefined)) throw new BadRequestException('Indique al menos un campo para actualizar.');
    if (!esAjuste && (dto.descripcion !== undefined || dto.cantidad !== undefined)) {
      throw new BadRequestException('La descripción y la cantidad de un concepto calculado se corrigen en su origen; solo puede cambiar el precio.');
    }

    const precioUnitario = dto.precioUnitario !== undefined ? new Decimal(dto.precioUnitario) : item.precioUnitario;
    const cantidad = dto.cantidad ?? item.cantidad;
    const motivo = textoLimpio(dto.motivo) ?? item.motivo;
    const vuelveAlCalculado = !esAjuste && item.precioCalculado !== null && precioUnitario.equals(item.precioCalculado);
    if (!vuelveAlCalculado && !motivo) throw new BadRequestException('Indique el motivo del cambio de importe.');

    await this.auditoria.transaccion(
      costos.pedidoId,
      actor,
      async (tx) => {
        await tx.costosPedidoItem.update({
          where: { id: itemId },
          data: {
            descripcion: esAjuste ? (textoLimpio(dto.descripcion) ?? item.descripcion) : undefined,
            cantidad,
            precioUnitario,
            subtotal: subtotalDeItem(item.tipo, cantidad, precioUnitario),
            motivo: vuelveAlCalculado ? null : motivo,
            modificadoPorId: vuelveAlCalculado ? null : actor.usuarioId,
            modificadoEn: vuelveAlCalculado ? null : new Date(),
            pendienteRevision: false,
            precioAnterior: null,
          },
        });
        await recalcularTotales(tx, costosId);
      },
      motivo,
    );
    return cargarCostos(this.prisma, costosId);
  }

  async mantener(costosId: string, itemId: string, actor: ActorCambio) {
    const costos = await cargarCostos(this.prisma, costosId);
    exigirBorrador(costos, 'revisar un ítem de');
    const item = this.buscarItem(costos, itemId);
    if (!item.pendienteRevision) throw new ConflictException('El ítem no está pendiente de revisión.');
    await this.auditoria.transaccion(costos.pedidoId, actor, (tx) =>
      tx.costosPedidoItem.update({ where: { id: itemId }, data: { pendienteRevision: false, precioAnterior: null } }),
    );
    return cargarCostos(this.prisma, costosId);
  }

  /** Quita un ajuste a mano; en un concepto calculado quita solo el precio acordado y vuelve al precio calculado. */
  async quitar(costosId: string, itemId: string, dto: MotivoCostosDto, actor: ActorCambio) {
    const costos = await cargarCostos(this.prisma, costosId);
    exigirBorrador(costos, 'quitar un ítem de');
    const item = this.buscarItem(costos, itemId);
    const quitaPrecioAcordado = item.origen === OrigenItemCosto.SISTEMA && item.precioCalculado !== null && !item.precioUnitario.equals(item.precioCalculado);
    if (item.origen === OrigenItemCosto.SISTEMA && !quitaPrecioAcordado) {
      throw new ConflictException('Un concepto calculado por el sistema no se quita; corrija el dato de origen en la Lista o el Diseño.');
    }
    const motivo = textoLimpio(dto.motivo);
    if (!motivo) throw new BadRequestException('Indique el motivo para quitar el ajuste.');
    await this.auditoria.transaccion(
      costos.pedidoId,
      actor,
      async (tx) => {
        if (quitaPrecioAcordado) await this.restablecerPrecioCalculado(tx, item);
        else await tx.costosPedidoItem.delete({ where: { id: itemId } });
        await recalcularTotales(tx, costosId);
      },
      motivo,
    );
    return cargarCostos(this.prisma, costosId);
  }

  private restablecerPrecioCalculado(tx: Prisma.TransactionClient, item: CostosConDetalle['items'][number]) {
    const precio = item.precioCalculado!;
    return tx.costosPedidoItem.update({
      where: { id: item.id },
      data: {
        precioUnitario: precio,
        subtotal: subtotalDeItem(item.tipo, item.cantidad, precio),
        motivo: null,
        modificadoPorId: null,
        modificadoEn: null,
        pendienteRevision: false,
        precioAnterior: null,
      },
    });
  }

  private buscarItem(costos: CostosConDetalle, itemId: string) {
    const item = costos.items.find((candidato) => candidato.id === itemId);
    if (!item) throw new NotFoundException('Ítem de costos no encontrado en esa versión.');
    return item;
  }
}
