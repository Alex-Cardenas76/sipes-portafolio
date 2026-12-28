import { Injectable, NotFoundException } from '@nestjs/common';
import { CanalAceptacion, EstadoProforma, Prisma, TipoDocumentoComercial } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { armarConfirmacion, ContenidoConfirmacion, DisenoDeCierre, EntregaDeDocumento, GrupoDeLista } from './documento-confirmacion';

type Cliente = Prisma.TransactionClient | PrismaService;

interface SnapshotLista {
  datos?: { grupos?: GrupoDeLista[]; telaPedido?: { etiqueta: string } | null; regalos?: Array<{ tipo: string; cantidad: number }> };
}

interface SnapshotDiseno {
  datos?: { disenos?: Array<DisenoDeCierre & { nombre: string }> };
}

export function entregaDeDocumento(entrega: {
  modalidad: string;
  nombreCompleto: string | null;
  celular: string | null;
  direccion: string | null;
  provincia: string | null;
  distrito: string | null;
  departamento?: string | null;
  agenciaDestino?: string | null;
  referencia?: string | null;
} | null): EntregaDeDocumento {
  return {
    modalidad: entrega?.modalidad ?? null,
    persona: entrega?.nombreCompleto?.trim() || null,
    telefono: entrega?.celular?.trim() || null,
    lugar: entrega?.direccion?.trim() || null,
    provincia: entrega?.provincia?.trim() || null,
    distrito: entrega?.distrito?.trim() || null,
    ...(entrega?.departamento?.trim() ? { departamento: entrega.departamento.trim() } : {}),
    ...(entrega?.agenciaDestino?.trim() ? { agenciaDestino: entrega.agenciaDestino.trim() } : {}),
    ...(entrega?.referencia?.trim() ? { referencia: entrega.referencia.trim() } : {}),
  };
}

export interface FirmaDocumento {
  nombre: string | null;
  dni: string | null;
  firmadaEn: Date;
  fechaAceptacion: Date | null;
  canalAceptacion: CanalAceptacion | null;
}

@Injectable()
export class DocumentoConfirmacionService {
  constructor(private readonly prisma: PrismaService) {}

  async armar(cliente: Cliente, id: string, fecha: Date): Promise<ContenidoConfirmacion> {
    const confirmacion = await cliente.proforma.findFirst({
      where: { id, tipo: TipoDocumentoComercial.CONFIRMACION },
      include: {
        items: { orderBy: [{ orden: 'asc' }, { id: 'asc' }] },
        versionBloqueLista: { select: { contenido: true } },
        versionBloqueDiseno: { select: { contenido: true } },
        pedido: {
          select: {
            codigo: true,
            nombreProyecto: true,
            fechaCompromiso: true,
            indicacionesCliente: true,
            observaciones: true,
            cliente: { select: { nombreFacturacion: true, numeroDocumento: true } },
            datosEntrega: { select: { modalidad: true, nombreCompleto: true, celular: true, direccion: true, provincia: true, distrito: true, departamento: true, agenciaDestino: true, referencia: true } },
          },
        },
      },
    });
    if (!confirmacion) throw new NotFoundException('Confirmación no encontrada.');
    const pagos = await cliente.pago.aggregate({ where: { pedidoId: confirmacion.pedidoId }, _sum: { monto: true } });
    const lista = confirmacion.versionBloqueLista.contenido as SnapshotLista | null;
    const diseno = confirmacion.versionBloqueDiseno.contenido as SnapshotDiseno | null;
    const disenos = diseno?.datos?.disenos ?? [];
    const { pedido } = confirmacion;
    return armarConfirmacion({
      version: confirmacion.version,
      fecha,
      codigoPedido: pedido.codigo,
      nombreProyecto: pedido.nombreProyecto,
      fechaEntrega: pedido.fechaCompromiso,
      indicacionesCliente: pedido.indicacionesCliente,
      observaciones: pedido.observaciones,
      telaPedido: lista?.datos?.telaPedido?.etiqueta ?? null,
      cliente: { nombre: pedido.cliente.nombreFacturacion, documento: pedido.cliente.numeroDocumento },
      items: confirmacion.items,
      subtotal: confirmacion.subtotal,
      porcentajeAdelanto: confirmacion.porcentajeAdelanto,
      montoAdelantoRequerido: confirmacion.montoAdelantoRequerido,
      pagado: pagos._sum.monto ?? new Prisma.Decimal(0),
      regalos: lista?.datos?.regalos ?? [],
      grupos: lista?.datos?.grupos ?? [],
      disenos: disenos.map((candidato) => ({ id: candidato.id, nombre: candidato.nombre })),
      configuraciones: disenos,
      entrega: entregaDeDocumento(pedido.datosEntrega),
    });
  }

  async obtener(id: string): Promise<{ contenido: ContenidoConfirmacion; estado: EstadoProforma; emitidaEn: Date | null; firma: FirmaDocumento | null }> {
    const confirmacion = await this.prisma.proforma.findFirst({
      where: { id, tipo: TipoDocumentoComercial.CONFIRMACION },
      select: { estado: true, emitidaEn: true, documentoCongelado: true, confirmadaEn: true, firmadoPorNombre: true, firmadoPorDni: true, fechaAceptacion: true, canalAceptacion: true },
    });
    if (!confirmacion) throw new NotFoundException('Confirmación no encontrada.');
    const contenido = confirmacion.documentoCongelado
      ? (confirmacion.documentoCongelado as unknown as ContenidoConfirmacion)
      : await this.armar(this.prisma, id, confirmacion.emitidaEn ?? new Date());
    // La firma se lee en vivo: el documento se congela al emitir, antes de que el cliente firme.
    const firma = confirmacion.confirmadaEn
      ? {
          nombre: confirmacion.firmadoPorNombre,
          dni: confirmacion.firmadoPorDni,
          firmadaEn: confirmacion.confirmadaEn,
          fechaAceptacion: confirmacion.fechaAceptacion,
          canalAceptacion: confirmacion.canalAceptacion,
        }
      : null;
    return { contenido, estado: confirmacion.estado, emitidaEn: confirmacion.emitidaEn, firma };
  }
}
