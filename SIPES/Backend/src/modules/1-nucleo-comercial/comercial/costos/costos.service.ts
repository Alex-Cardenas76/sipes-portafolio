import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EstadoCostos, EstadoPedido, Prisma } from '@prisma/client';
import { PrismaService } from '../../../../core/prisma/prisma.service';
import { cierresVigentes } from '../../../../core/utils/cierres-vigentes';
import { ADELANTO_MINIMO_PORCENTAJE } from '../../../../core/utils/reglas-comerciales';
import { ActorCambio, AuditoriaService } from '../../../5-auditoria/auditoria/auditoria.service';
import { calcularConEntrada, cargarEntradaCalculo } from '../entrada-calculo';
import { itemsDesdeCalculo, totalesDe } from './costos-calculo';
import { ItemAnterior, trasladarAjustes } from './costos-traslado';
import { cargarCostos, detalleCostos, exigirBorrador, recalcularTotales } from './costos-comun';
import { CalcularCostosDto, ConfirmarCostosDto, DefinirAdelantoCostosDto } from './dto/costos.dto';

const Decimal = Prisma.Decimal;
const ESTADOS_PEDIDO_TERMINAL: EstadoPedido[] = [EstadoPedido.CANCELADO, EstadoPedido.ENTREGADO];
const ESTADOS_VIGENTES = [EstadoCostos.BORRADOR, EstadoCostos.CONFIRMADO];

function comoItemAnterior(item: Prisma.CostosPedidoItemGetPayload<object>): ItemAnterior {
  return {
    origen: item.origen,
    tipo: item.tipo,
    claveConcepto: item.claveConcepto,
    descripcion: item.descripcion,
    cantidad: item.cantidad,
    precioCalculado: item.precioCalculado,
    precioUnitario: item.precioUnitario,
    tarifaId: item.tarifaId,
    valorTarifaCongelado: item.valorTarifaCongelado,
    desglose: (item.desglose ?? undefined) as Prisma.InputJsonValue | undefined,
    motivo: item.motivo,
    modificadoPorId: item.modificadoPorId,
    modificadoEn: item.modificadoEn,
  };
}

@Injectable()
export class CostosService {
  private readonly registro = new Logger(CostosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async listar(pedidoId: string) {
    await this.exigirPedido(pedidoId);
    return this.prisma.costosPedido.findMany({ where: { pedidoId }, orderBy: { version: 'desc' }, include: detalleCostos });
  }

  async vigente(pedidoId: string) {
    await this.exigirPedido(pedidoId);
    const costos = await this.prisma.costosPedido.findFirst({
      where: { pedidoId, estado: { in: ESTADOS_VIGENTES } },
      include: detalleCostos,
    });
    if (!costos) throw new NotFoundException('El pedido todavía no tiene costos calculados.');
    return costos;
  }

  obtener(id: string) {
    return cargarCostos(this.prisma, id);
  }

  /**
   * Calcula una versión de costos desde los cierres vigentes. Si hay una versión anterior reemplazada por una reapertura,
   * conserva sus ajustes de Recepción marcados como pendientes de revisión y hereda su porcentaje de adelanto.
   */
  async calcular(pedidoId: string, dto: CalcularCostosDto, actor: ActorCambio) {
    await this.exigirPedido(pedidoId, true);
    const entrada = await cargarEntradaCalculo(this.prisma, pedidoId);
    const { items, advertencias } = calcularConEntrada(entrada);
    const calculados = itemsDesdeCalculo(items, entrada.tarifas);

    const id = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const cierres = await cierresVigentes(tx, pedidoId);
      if (cierres.diseno.id !== entrada.cierres.diseno.id || cierres.lista.id !== entrada.cierres.lista.id) {
        throw new ConflictException('Los cierres cambiaron mientras se calculaban los costos; repita la operación.');
      }
      const vigente = await tx.costosPedido.findFirst({ where: { pedidoId, estado: { in: ESTADOS_VIGENTES } }, select: { id: true } });
      if (vigente) throw new ConflictException('El pedido ya tiene costos vigentes; revíselos o confírmelos.');

      const anterior = await tx.costosPedido.findFirst({
        where: { pedidoId, estado: EstadoCostos.REEMPLAZADO, reemplazadaPor: null },
        orderBy: { version: 'desc' },
        include: { items: { orderBy: { orden: 'asc' } } },
      });
      const nuevos = anterior ? trasladarAjustes(calculados, anterior.items.map(comoItemAnterior)) : calculados;
      const porcentaje = new Decimal(dto.porcentajeAdelanto ?? anterior?.porcentajeAdelanto ?? ADELANTO_MINIMO_PORCENTAJE);
      const { subtotal, montoAdelantoRequerido } = totalesDe(
        nuevos.map((item) => item.subtotal),
        porcentaje,
      );
      const ultima = await tx.costosPedido.aggregate({ where: { pedidoId }, _max: { version: true } });
      const creados = await tx.costosPedido.create({
        data: {
          pedidoId,
          version: (ultima._max.version ?? 0) + 1,
          versionBloqueDisenoId: cierres.diseno.id,
          versionBloqueListaId: cierres.lista.id,
          subtotal,
          porcentajeAdelanto: porcentaje,
          montoAdelantoRequerido,
          advertencias,
          reemplazaAId: anterior?.id ?? null,
          creadoPorId: actor.usuarioId ?? null,
        },
      });
      for (const item of nuevos) await tx.costosPedidoItem.create({ data: { ...item, costosId: creados.id } });
      return creados.id;
    });
    return cargarCostos(this.prisma, id);
  }

  /**
   * Calcula los costos cuando Lista y Diseño quedan cerrados a la vez. Nunca interrumpe el cierre: si todavía no se
   * pueden calcular (falta un bloque, una tarifa o ya hay costos vigentes) devuelve null y Recepción los calcula a mano.
   */
  async calcularTrasCierre(pedidoId: string, actor: ActorCambio) {
    try {
      await cierresVigentes(this.prisma, pedidoId);
      const vigente = await this.prisma.costosPedido.findFirst({ where: { pedidoId, estado: { in: ESTADOS_VIGENTES } }, select: { id: true } });
      if (vigente) return null;
      return await this.calcular(pedidoId, {}, actor);
    } catch (error) {
      this.registro.warn(`No se calcularon los costos del pedido ${pedidoId} tras el cierre: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  async definirAdelanto(id: string, dto: DefinirAdelantoCostosDto, actor: ActorCambio) {
    const costos = await cargarCostos(this.prisma, id);
    exigirBorrador(costos, 'cambiar el adelanto de');
    await this.auditoria.transaccion(costos.pedidoId, actor, (tx) => recalcularTotales(tx, id, new Decimal(dto.porcentajeAdelanto)));
    return cargarCostos(this.prisma, id);
  }

  async confirmar(id: string, dto: ConfirmarCostosDto, actor: ActorCambio) {
    const costos = await cargarCostos(this.prisma, id);
    exigirBorrador(costos, 'confirmar');
    const pendientes = costos.items.filter((item) => item.pendienteRevision).length;
    if (pendientes > 0) {
      throw new BadRequestException(`Hay ${pendientes} ajuste${pendientes === 1 ? '' : 's'} pendiente${pendientes === 1 ? '' : 's'} de revisión; mantenga, edite o quite cada uno.`);
    }
    const advertencias = Array.isArray(costos.advertencias) ? costos.advertencias : [];
    if (advertencias.length > 0 && !dto.advertenciasRevisadas) {
      throw new BadRequestException('El cálculo tiene advertencias; revíselas y confirme con advertenciasRevisadas.');
    }
    if (costos.subtotal.lte(0)) throw new BadRequestException('El total de los costos debe ser mayor que cero.');

    await this.auditoria.transaccion(costos.pedidoId, actor, async (tx) => {
      const cierres = await cierresVigentes(tx, costos.pedidoId);
      if (cierres.diseno.id !== costos.versionBloqueDiseno.id || cierres.lista.id !== costos.versionBloqueLista.id) {
        throw new ConflictException('Los datos del pedido cambiaron. Recalcule los costos antes de confirmar.');
      }
      await tx.costosPedido.update({
        where: { id },
        data: { estado: EstadoCostos.CONFIRMADO, confirmadoPorId: actor.usuarioId, confirmadoEn: new Date() },
      });
    });
    return cargarCostos(this.prisma, id);
  }

  private async exigirPedido(pedidoId: string, editable = false) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (editable && ESTADOS_PEDIDO_TERMINAL.includes(pedido.estado)) throw new ConflictException('El pedido ya no admite costos.');
  }
}
