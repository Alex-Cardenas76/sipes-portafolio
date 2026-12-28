import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPedido, EstadoProforma, ModalidadEntrega, Prisma, TipoDocumentoComercial } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { posicionDePago } from './adelanto-saldo';
import { AnularPagoDto, RegistrarPagoDto } from './dto/pago.dto';
import { ProformaStorageService } from './proforma-storage.service';

const Decimal = Prisma.Decimal;
const ESTADOS_ACTIVOS: EstadoProforma[] = [EstadoProforma.GENERADA, EstadoProforma.ENVIADA, EstadoProforma.FIRMADA];

@Injectable()
export class PagoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly archivos: ProformaStorageService,
  ) {}

  async listar(pedidoId: string) {
    await this.exigirPedido(pedidoId);
    return this.prisma.pago.findMany({
      where: { pedidoId },
      orderBy: [{ fechaPago: 'asc' }, { id: 'asc' }],
      include: {
        registradoPor: { select: { id: true, nombre: true } },
        proforma: { select: { id: true, version: true } },
        anulacion: { select: { id: true, motivoAnulacion: true, fechaPago: true, registradoPor: { select: { id: true, nombre: true } } } },
      },
    }).then((pagos) => pagos.map((pago) => ({ ...pago, anulado: pago.anulacion !== null })));
  }

  async resumen(pedidoId: string, soloRecojo = false) {
    const pedido = await this.exigirPedido(pedidoId);
    if (soloRecojo) await this.exigirRecojoDespacho(this.prisma, pedidoId);
    const [confirmacion, proforma, pagos, bloque] = await Promise.all([
      this.documentoActivo(pedidoId, TipoDocumentoComercial.CONFIRMACION),
      this.documentoActivo(pedidoId, TipoDocumentoComercial.PROFORMA),
      this.prisma.pago.aggregate({ where: { pedidoId }, _sum: { monto: true } }),
      this.prisma.bloquePedido.findUnique({ where: { pedidoId_tipo: { pedidoId, tipo: 'COMERCIAL' } }, select: { estado: true } }),
    ]);
    const pagado = pagos._sum.monto ?? new Decimal(0);
    const posicion = confirmacion ? posicionDePago(confirmacion.subtotal, confirmacion.adelantoExigido, pagado) : null;
    return {
      pedidoId,
      estadoPedido: pedido.estado,
      confirmacionActiva: confirmacion,
      proformaActiva: proforma,
      pagado,
      saldo: posicion?.saldo ?? null,
      adelantoRequerido: posicion?.adelantoRequerido ?? null,
      adelantoPendiente: posicion?.adelantoPendiente ?? null,
      adelantoCompleto: posicion?.adelantoCompleto ?? false,
      excedente: posicion?.excedente ?? null,
      comercialCerrado: bloque?.estado === 'CERRADO',
    };
  }

  private documentoActivo(pedidoId: string, tipo: TipoDocumentoComercial) {
    return this.prisma.proforma.findFirst({
      where: { pedidoId, tipo, estado: { in: ESTADOS_ACTIVOS } },
      select: { id: true, version: true, estado: true, subtotal: true, porcentajeAdelanto: true, montoAdelantoRequerido: true, adelantoExigido: true },
    });
  }

  async registrar(pedidoId: string, dto: RegistrarPagoDto, comprobante: Express.Multer.File | undefined, actor: ActorCambio, soloRecojo = false) {
    await this.exigirPedido(pedidoId);
    if (soloRecojo) await this.exigirRecojoDespacho(this.prisma, pedidoId);
    const monto = new Decimal(dto.monto);
    const almacenado = comprobante ? await this.archivos.subirComprobante(pedidoId, comprobante) : null;
    try {
      const id = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
        if (soloRecojo) await this.exigirRecojoDespacho(tx, pedidoId);
        const proforma = await tx.proforma.findFirst({
          where: { pedidoId, tipo: TipoDocumentoComercial.CONFIRMACION, estado: EstadoProforma.FIRMADA },
          select: { id: true, subtotal: true },
        });
        if (!proforma) throw new BadRequestException('El pago requiere una confirmación firmada del pedido.');
        const acumulado = await tx.pago.aggregate({ where: { pedidoId }, _sum: { monto: true } });
        const pendiente = proforma.subtotal.sub(acumulado._sum.monto ?? new Decimal(0));
        if (pendiente.lte(0)) {
          throw new BadRequestException('El pedido ya está pagado por completo; no admite más pagos.');
        }
        if (monto.gt(pendiente)) {
          throw new BadRequestException(`El pago supera el saldo pendiente (${pendiente.toFixed(2)}).`);
        }
        const pago = await tx.pago.create({
          data: {
            pedidoId,
            proformaId: proforma.id,
            monto,
            medio: dto.medio,
            numeroOperacion: sanitizarTexto(dto.numeroOperacion),
            comprobanteUrl: almacenado?.referencia ?? null,
            fechaPago: dto.fechaPago ?? new Date(),
            registradoPorId: actor.usuarioId,
            notas: sanitizarTexto(dto.notas),
          },
          select: { id: true },
        });
        return pago.id;
      });
      const [pago, resumen] = await Promise.all([
        this.prisma.pago.findUnique({ where: { id }, include: { registradoPor: { select: { id: true, nombre: true } } } }),
        this.resumen(pedidoId),
      ]);
      return { pago, resumen };
    } catch (error) {
      if (almacenado) await this.archivos.eliminar(almacenado.path).catch(() => undefined);
      throw error;
    }
  }

  async anular(pedidoId: string, id: string, dto: AnularPagoDto, actor: ActorCambio) {
    await this.exigirPedido(pedidoId);
    const anulacionId = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const original = await tx.pago.findFirst({
        where: { id, pedidoId },
        select: { id: true, monto: true, medio: true, numeroOperacion: true, proformaId: true, anulaAPagoId: true, anulacion: { select: { id: true } } },
      });
      if (!original) throw new NotFoundException('Pago no encontrado en el pedido.');
      if (original.anulaAPagoId) throw new ConflictException('Una anulación no se puede anular.');
      if (original.anulacion) throw new ConflictException('El pago ya fue anulado.');
      const anulacion = await tx.pago.create({
        data: {
          pedidoId,
          proformaId: original.proformaId,
          monto: original.monto.neg(),
          medio: original.medio,
          numeroOperacion: original.numeroOperacion,
          anulaAPagoId: original.id,
          motivoAnulacion: sanitizarTexto(dto.motivo),
          registradoPorId: actor.usuarioId,
        },
        select: { id: true, monto: true, anulaAPagoId: true, motivoAnulacion: true },
      });
      return anulacion.id;
    });
    const [pago, resumen] = await Promise.all([
      this.prisma.pago.findUnique({ where: { id: anulacionId }, include: { registradoPor: { select: { id: true, nombre: true } } } }),
      this.resumen(pedidoId),
    ]);
    return { pago, resumen };
  }

  async enlaceComprobante(pedidoId: string, id: string) {
    const pago = await this.prisma.pago.findFirst({ where: { id, pedidoId }, select: { comprobanteUrl: true } });
    if (!pago) throw new NotFoundException('Pago no encontrado en el pedido.');
    if (!pago.comprobanteUrl) throw new ConflictException('El pago no tiene comprobante adjunto.');
    return this.archivos.firmar(pago.comprobanteUrl);
  }

  private async exigirRecojoDespacho(cliente: PrismaService | Prisma.TransactionClient, pedidoId: string) {
    const pedido = await cliente.pedido.findUnique({
      where: { id: pedidoId },
      select: { estado: true, datosEntrega: { select: { modalidad: true } } },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (pedido.estado !== EstadoPedido.LISTO_PARA_ENTREGA || pedido.datosEntrega?.modalidad !== ModalidadEntrega.RECOJO_EN_LOCAL) {
      throw new ForbiddenException('Despacho solo puede consultar y registrar pagos en pedidos listos para recojo en local.');
    }
  }

  private async exigirPedido(pedidoId: string) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true, estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    return pedido;
  }
}
