import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoCostos, EstadoProforma, Prisma, TipoDocumentoComercial } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { cierresVigentes } from '../../../core/utils/cierres-vigentes';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { CrearDocumentoDto } from './dto/proforma.dto';
import { formatearNumero } from './documento-proforma';
import { itemsDeDocumento } from './items-desde-costos';
import { DocumentoConfirmacionService } from './documento-confirmacion.service';
import { DocumentoProformaService } from './documento-proforma.service';
import { ProformaStorageService } from './proforma-storage.service';

const ESTADOS_ACTIVOS: EstadoProforma[] = [EstadoProforma.GENERADA, EstadoProforma.ENVIADA, EstadoProforma.FIRMADA];
const ESTADOS_PEDIDO_TERMINAL = ['CANCELADO', 'ENTREGADO'];
const NOMBRE_DOCUMENTO: Record<TipoDocumentoComercial, string> = {
  [TipoDocumentoComercial.PROFORMA]: 'proforma',
  [TipoDocumentoComercial.CONFIRMACION]: 'confirmación',
};
const ESTADOS_RECHAZABLES: Record<TipoDocumentoComercial, EstadoProforma[]> = {
  [TipoDocumentoComercial.PROFORMA]: [EstadoProforma.ENVIADA],
  [TipoDocumentoComercial.CONFIRMACION]: [EstadoProforma.GENERADA, EstadoProforma.ENVIADA],
};

export const detalleDocumento = Prisma.validator<Prisma.ProformaInclude>()({
  items: { orderBy: [{ orden: 'asc' }, { id: 'asc' }] },
  versionBloqueDiseno: { select: { id: true, numero: true } },
  versionBloqueLista: { select: { id: true, numero: true } },
  costos: { select: { id: true, version: true } },
});

@Injectable()
export class ProformaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly archivos: ProformaStorageService,
    private readonly documentos: DocumentoProformaService,
    private readonly confirmaciones: DocumentoConfirmacionService,
  ) {}

  private async exigirPedidoEditable(pedidoId: string, tipo: TipoDocumentoComercial) {
    const pedido = await this.prisma.pedido.findUnique({ where: { id: pedidoId }, select: { id: true, estado: true } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');
    if (ESTADOS_PEDIDO_TERMINAL.includes(pedido.estado)) throw new ConflictException(`El pedido ya no admite ${NOMBRE_DOCUMENTO[tipo]}s.`);
  }

  private async cargar(tx: Prisma.TransactionClient | PrismaService, id: string, tipo: TipoDocumentoComercial) {
    const documento = await tx.proforma.findUnique({ where: { id }, include: detalleDocumento });
    if (!documento || documento.tipo !== tipo) throw new NotFoundException(`${tipo === TipoDocumentoComercial.CONFIRMACION ? 'Confirmación' : 'Proforma'} no encontrada.`);
    return documento;
  }

  private exigirEstado(documento: { estado: EstadoProforma }, permitidos: EstadoProforma[], accion: string, tipo: TipoDocumentoComercial) {
    if (!permitidos.includes(documento.estado)) {
      throw new ConflictException(`No se puede ${accion} una ${NOMBRE_DOCUMENTO[tipo]} en estado ${documento.estado}.`);
    }
  }

  async listar(pedidoId: string, tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA) {
    return this.prisma.proforma.findMany({ where: { pedidoId, tipo }, orderBy: { version: 'desc' }, include: detalleDocumento });
  }

  async obtener(id: string, tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA) {
    return this.cargar(this.prisma, id, tipo);
  }

  /**
   * Genera el borrador del documento desde la versión de costos confirmada del pedido: copia sus conceptos y toma de ella
   * el total y el adelanto, de modo que la proforma y la confirmación siempre usan los mismos importes.
   */
  async crear(pedidoId: string, dto: CrearDocumentoDto, actor: ActorCambio, tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA) {
    await this.exigirPedidoEditable(pedidoId, tipo);
    const id = await this.auditoria.transaccion(pedidoId, actor, async (tx) => {
      const cierres = await cierresVigentes(tx, pedidoId);
      const costos = await tx.costosPedido.findFirst({
        where: { pedidoId, estado: EstadoCostos.CONFIRMADO },
        include: { items: true },
      });
      if (!costos) throw new ConflictException(`Confirme los costos del pedido antes de generar la ${NOMBRE_DOCUMENTO[tipo]}.`);
      if (costos.versionBloqueDisenoId !== cierres.diseno.id || costos.versionBloqueListaId !== cierres.lista.id) {
        throw new ConflictException('Los datos del pedido cambiaron. Recalcule y confirme los costos antes de continuar.');
      }
      if (dto.reemplazaAId) {
        const previa = await tx.proforma.findFirst({
          where: { id: dto.reemplazaAId, pedidoId, tipo },
          select: { id: true, reemplazadaPor: { select: { id: true } } },
        });
        if (!previa) throw new BadRequestException(`La ${NOMBRE_DOCUMENTO[tipo]} a reemplazar no pertenece al pedido.`);
        if (previa.reemplazadaPor) throw new ConflictException(`Esa ${NOMBRE_DOCUMENTO[tipo]} ya tiene un reemplazo.`);
      }
      const ultima = await tx.proforma.aggregate({ where: { pedidoId }, _max: { version: true } });
      const creada = await tx.proforma.create({
        data: {
          pedidoId,
          tipo,
          version: (ultima._max.version ?? 0) + 1,
          costosId: costos.id,
          versionBloqueDisenoId: cierres.diseno.id,
          versionBloqueListaId: cierres.lista.id,
          subtotal: costos.subtotal,
          porcentajeAdelanto: costos.porcentajeAdelanto,
          montoAdelantoRequerido: costos.montoAdelantoRequerido,
          adelantoExigido: costos.montoAdelantoRequerido,
          creadoPorId: actor.usuarioId,
          reemplazaAId: dto.reemplazaAId ?? null,
        },
      });
      for (const item of itemsDeDocumento(costos.items)) {
        await tx.proformaItem.create({ data: { ...item, proformaId: creada.id } });
      }
      return creada.id;
    });
    return this.cargar(this.prisma, id, tipo);
  }

  private async congelar(
    tx: Prisma.TransactionClient,
    id: string,
    tipo: TipoDocumentoComercial,
    emitidaEn: Date,
    numeroEsperado?: number,
  ) {
    if (tipo === TipoDocumentoComercial.CONFIRMACION) {
      const documento = await this.confirmaciones.armar(tx, id, emitidaEn);
      return { numeroCotizacion: null, documentoCongelado: documento as unknown as Prisma.InputJsonObject };
    }
    const [{ valor: numeroCotizacion }] = await tx.$queryRaw<Array<{ valor: number }>>`
      UPDATE "ContadorGlobal" SET valor = valor + 1 WHERE clave = 'proforma_cotizacion' RETURNING valor`;
    if (numeroEsperado !== undefined && numeroEsperado !== numeroCotizacion) {
      throw new ConflictException({
        statusCode: 409,
        message: `El número de cotización ${formatearNumero(numeroEsperado)} ya fue tomado; genere el PDF de nuevo con el ${formatearNumero(numeroCotizacion)}.`,
        error: 'Conflict',
        numeroEsperado: formatearNumero(numeroCotizacion),
      });
    }
    const documento = await this.documentos.armar(tx, id, { numeroCotizacion, fecha: emitidaEn });
    return { numeroCotizacion, documentoCongelado: documento as unknown as Prisma.InputJsonObject };
  }

  async emitir(
    id: string,
    actor: ActorCambio,
    archivo: Express.Multer.File | undefined,
    numeroEsperado?: number,
    tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA,
  ) {
    const documento = await this.cargar(this.prisma, id, tipo);
    this.exigirEstado(documento, [EstadoProforma.BORRADOR], 'emitir', tipo);
    if (tipo === TipoDocumentoComercial.PROFORMA) await this.documentos.exigirConfiguracion();
    if (!archivo) throw new BadRequestException(`Adjunte el PDF de la ${NOMBRE_DOCUMENTO[tipo]} en el campo pdf.`);
    const emitidaEn = new Date();
    const almacenado = await this.archivos.subirPdfEmitido(documento.pedidoId, archivo);
    try {
      await this.auditoria.transaccion(documento.pedidoId, actor, async (tx) => {
        const vigente = await tx.proforma.findUnique({ where: { id }, select: { estado: true, reemplazaAId: true } });
        this.exigirEstado(vigente, [EstadoProforma.BORRADOR], 'emitir', tipo);
        const activa = await tx.proforma.findFirst({
          where: { pedidoId: documento.pedidoId, tipo, estado: { in: ESTADOS_ACTIVOS }, id: { not: id } },
          select: { id: true },
        });
        if (activa) {
          if (vigente.reemplazaAId !== activa.id) {
            throw new ConflictException(`Ya existe una ${NOMBRE_DOCUMENTO[tipo]} activa; cree la nueva indicando cuál reemplaza.`);
          }
          await tx.proforma.update({ where: { id: activa.id }, data: { estado: EstadoProforma.REEMPLAZADA } });
        }
        const { numeroCotizacion, documentoCongelado } = await this.congelar(tx, id, tipo, emitidaEn, numeroEsperado);
        await tx.proforma.update({
          where: { id },
          data: {
            estado: EstadoProforma.GENERADA,
            numeroCotizacion,
            documentoCongelado,
            pdfGeneradoUrl: almacenado.referencia,
            emitidaPorId: actor.usuarioId,
            emitidaEn,
          },
        });
      });
    } catch (error) {
      await this.archivos.eliminar(almacenado.path).catch(() => undefined);
      throw error;
    }
    return this.cargar(this.prisma, id, tipo);
  }

  async marcarEnviada(id: string, actor: ActorCambio) {
    const proforma = await this.cargar(this.prisma, id, TipoDocumentoComercial.PROFORMA);
    this.exigirEstado(proforma, [EstadoProforma.GENERADA], 'enviar', TipoDocumentoComercial.PROFORMA);
    await this.auditoria.transaccion(proforma.pedidoId, actor, (tx) =>
      tx.proforma.update({ where: { id }, data: { estado: EstadoProforma.ENVIADA } }),
    );
    return this.cargar(this.prisma, id, TipoDocumentoComercial.PROFORMA);
  }

  async rechazarFirmaDeProforma(id: string) {
    await this.cargar(this.prisma, id, TipoDocumentoComercial.PROFORMA);
    throw new ConflictException('Una proforma no se firma: el documento que firma el cliente es la confirmación del pedido.');
  }

  async rechazar(id: string, actor: ActorCambio, motivo?: string, tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA) {
    const documento = await this.cargar(this.prisma, id, tipo);
    this.exigirEstado(documento, ESTADOS_RECHAZABLES[tipo], 'rechazar', tipo);
    await this.auditoria.transaccion(
      documento.pedidoId,
      actor,
      (tx) => tx.proforma.update({ where: { id }, data: { estado: EstadoProforma.RECHAZADA } }),
      sanitizarTexto(motivo),
    );
    return this.cargar(this.prisma, id, tipo);
  }

  async anular(id: string, actor: ActorCambio, motivo?: string, tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA) {
    const documento = await this.cargar(this.prisma, id, tipo);
    this.exigirEstado(documento, [EstadoProforma.BORRADOR, EstadoProforma.GENERADA, EstadoProforma.ENVIADA], 'anular', tipo);
    await this.auditoria.transaccion(
      documento.pedidoId,
      actor,
      (tx) => tx.proforma.update({ where: { id }, data: { estado: EstadoProforma.ANULADA } }),
      sanitizarTexto(motivo),
    );
    return this.cargar(this.prisma, id, tipo);
  }

  async enlacePdf(id: string, firmada: boolean, tipo: TipoDocumentoComercial = TipoDocumentoComercial.PROFORMA) {
    const documento = await this.cargar(this.prisma, id, tipo);
    const referencia = firmada ? documento.pdfFirmadoUrl : documento.pdfGeneradoUrl;
    if (!referencia) {
      throw new NotFoundException(`La ${NOMBRE_DOCUMENTO[tipo]} aún no tiene ${firmada ? 'archivo firmado' : 'PDF emitido'}.`);
    }
    return this.archivos.firmar(referencia);
  }
}
