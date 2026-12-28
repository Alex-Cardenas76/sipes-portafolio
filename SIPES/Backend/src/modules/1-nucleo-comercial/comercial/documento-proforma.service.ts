import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CanalAprobacion, EstadoProforma, Prisma, TipoDocumentoComercial } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ConfiguracionEmpresaService } from './configuracion-empresa.service';
import { armarDocumento, canalComun, ContenidoDocumento, formatearNumero } from './documento-proforma';

type Cliente = Prisma.TransactionClient | PrismaService;

interface SnapshotDiseno {
  datos?: { disenos?: Array<{ versionAprobada?: { canalAprobacion?: CanalAprobacion | null } | null }> };
}

@Injectable()
export class DocumentoProformaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configuracion: ConfiguracionEmpresaService,
  ) {}

  async exigirConfiguracion(tx: Cliente = this.prisma) {
    const configuracion = await this.configuracion.obtener(tx);
    if (!configuracion) {
      throw new ConflictException('Falta configurar los datos de la empresa (cuenta, teléfono, plazos); lo hace un administrador.');
    }
    return configuracion;
  }

  /** Arma el documento con los datos vigentes de la empresa. Al emitir se congela el resultado. */
  async armar(tx: Cliente, id: string, opciones: { numeroCotizacion: number | null; fecha: Date }): Promise<ContenidoDocumento> {
    const proforma = await tx.proforma.findUnique({
      where: { id },
      include: {
        items: { orderBy: [{ orden: 'asc' }, { id: 'asc' }] },
        pedido: { select: { codigo: true, cliente: { select: { nombreFacturacion: true, numeroDocumento: true } } } },
      },
    });
    if (!proforma || proforma.tipo !== TipoDocumentoComercial.PROFORMA) throw new NotFoundException('Proforma no encontrada.');
    const [empresa, cierreDiseno] = await Promise.all([
      this.exigirConfiguracion(tx),
      tx.versionBloque.findUnique({ where: { id: proforma.versionBloqueDisenoId }, select: { contenido: true } }),
    ]);
    const disenos = (cierreDiseno?.contenido as SnapshotDiseno | null)?.datos?.disenos ?? [];
    return armarDocumento({
      version: proforma.version,
      numeroCotizacion: opciones.numeroCotizacion,
      fecha: opciones.fecha,
      codigoPedido: proforma.pedido.codigo,
      cliente: { nombre: proforma.pedido.cliente.nombreFacturacion, documento: proforma.pedido.cliente.numeroDocumento },
      items: proforma.items,
      subtotal: proforma.subtotal,
      porcentajeAdelanto: proforma.porcentajeAdelanto,
      montoAdelantoRequerido: proforma.montoAdelantoRequerido,
      canalAprobacion: canalComun(disenos.map((diseno) => diseno.versionAprobada?.canalAprobacion)),
      empresa,
    });
  }

  /** El número que recibiría la próxima emisión, sin reservarlo; solo tiene sentido en un borrador. */
  private async numeroPropuesto(estado: EstadoProforma) {
    if (estado !== EstadoProforma.BORRADOR) return null;
    const contador = await this.prisma.contadorGlobal.findUnique({ where: { clave: 'proforma_cotizacion' }, select: { valor: true } });
    return formatearNumero((contador?.valor ?? 0) + 1);
  }

  /** Una proforma emitida devuelve lo congelado al emitir; un borrador, el documento con los datos vigentes. */
  async obtener(id: string) {
    const proforma = await this.prisma.proforma.findUnique({
      where: { id },
      select: { tipo: true, estado: true, emitidaEn: true, numeroCotizacion: true, documentoCongelado: true },
    });
    if (!proforma || proforma.tipo !== TipoDocumentoComercial.PROFORMA) throw new NotFoundException('Proforma no encontrada.');
    const contenido = proforma.documentoCongelado
      ? (proforma.documentoCongelado as unknown as ContenidoDocumento)
      : await this.armar(this.prisma, id, { numeroCotizacion: proforma.numeroCotizacion, fecha: proforma.emitidaEn ?? new Date() });
    return { contenido, estado: proforma.estado, emitidaEn: proforma.emitidaEn, numeroCotizacionPropuesto: await this.numeroPropuesto(proforma.estado) };
  }
}
