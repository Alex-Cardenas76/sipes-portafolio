import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CanalFirmaConfirmacion, EstadoProforma, TipoDocumentoComercial } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { ActorCambio, AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { resolverFechaAceptacion } from './aceptacion';
import { FirmarConfirmacionDto } from './dto/confirmacion.dto';
import { DocumentoConfirmacionService } from './documento-confirmacion.service';
import { ProformaService } from './proforma.service';
import { ProformaStorageService } from './proforma-storage.service';

const ESTADOS_FIRMABLES: EstadoProforma[] = [EstadoProforma.GENERADA, EstadoProforma.ENVIADA];

@Injectable()
export class ConfirmacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly archivos: ProformaStorageService,
    private readonly documentos: DocumentoConfirmacionService,
    private readonly proformas: ProformaService,
  ) {}

  documento(id: string) {
    return this.documentos.obtener(id);
  }

  /** Nombre y DNI son obligatorios con cualquier medio; la captura es opcional y solo cambia cómo se guarda la evidencia. */
  private datosDeAceptacion(dto: FirmarConfirmacionDto, captura: Express.Multer.File | undefined) {
    const nombre = sanitizarTexto(dto.nombre)?.trim() || null;
    const telefono = sanitizarTexto(dto.telefono)?.trim() || null;
    const dni = dto.dni?.trim() || null;
    if (!nombre || !dni) {
      throw new BadRequestException('Indique el nombre y el DNI del cliente que aceptó.');
    }
    const canal: CanalFirmaConfirmacion = captura ? CanalFirmaConfirmacion.CAPTURA : CanalFirmaConfirmacion.BOTON;
    return { canal, nombre, telefono, dni };
  }

  async firmar(id: string, dto: FirmarConfirmacionDto, captura: Express.Multer.File | undefined, actor: ActorCambio) {
    const confirmacion = await this.prisma.proforma.findFirst({
      where: { id, tipo: TipoDocumentoComercial.CONFIRMACION },
      select: { pedidoId: true, estado: true, emitidaEn: true },
    });
    if (!confirmacion) throw new NotFoundException('Confirmación no encontrada.');
    if (!ESTADOS_FIRMABLES.includes(confirmacion.estado)) {
      throw new ConflictException(`No se puede registrar la aceptación de una confirmación en estado ${confirmacion.estado}.`);
    }
    const { canal, nombre, telefono, dni } = this.datosDeAceptacion(dto, captura);
    const registradaEn = new Date();
    const fechaAceptacion = resolverFechaAceptacion(dto.fechaAceptacion, confirmacion.emitidaEn, registradaEn);
    const almacenada = captura ? await this.archivos.subirCapturaFirma(confirmacion.pedidoId, captura) : null;
    try {
      await this.auditoria.transaccion(confirmacion.pedidoId, actor, async (tx) => {
        const vigente = await tx.proforma.findUnique({ where: { id }, select: { estado: true, montoAdelantoRequerido: true } });
        if (!vigente || !ESTADOS_FIRMABLES.includes(vigente.estado)) {
          throw new ConflictException('La confirmación cambió de estado mientras se registraba la aceptación; revise y repita.');
        }
        await tx.proforma.update({
          where: { id },
          data: {
            estado: EstadoProforma.FIRMADA,
            canalFirma: canal,
            pdfFirmadoUrl: almacenada?.referencia ?? null,
            firmadoPorNombre: nombre,
            firmadoPorTelefono: telefono,
            firmadoPorDni: dni,
            confirmadaPorId: actor.usuarioId,
            confirmadaEn: registradaEn,
            fechaAceptacion,
            canalAceptacion: dto.canalAceptacion,
            adelantoExigido: vigente.montoAdelantoRequerido,
          },
        });
      });
    } catch (error) {
      if (almacenada) await this.archivos.eliminar(almacenada.path).catch(() => undefined);
      throw error;
    }
    return this.proformas.obtener(id, TipoDocumentoComercial.CONFIRMACION);
  }

  /** Guarda el PDF firmado que genera el frontend tras la firma con nombre y DNI. Se fija una sola vez. */
  async subirPdfFirmado(id: string, pdf: Express.Multer.File | undefined, actor: ActorCambio) {
    const confirmacion = await this.prisma.proforma.findFirst({
      where: { id, tipo: TipoDocumentoComercial.CONFIRMACION },
      select: { pedidoId: true, estado: true, canalFirma: true, pdfFirmadoUrl: true },
    });
    if (!confirmacion) throw new NotFoundException('Confirmación no encontrada.');
    if (confirmacion.estado !== EstadoProforma.FIRMADA || confirmacion.canalFirma !== CanalFirmaConfirmacion.BOTON) {
      throw new ConflictException('Solo una confirmación firmada con nombre y DNI admite el PDF firmado.');
    }
    if (confirmacion.pdfFirmadoUrl) throw new ConflictException('La confirmación ya tiene su PDF firmado.');
    if (!pdf) throw new BadRequestException('Adjunte el PDF firmado en el campo pdf.');
    const almacenada = await this.archivos.subirPdfFirmado(confirmacion.pedidoId, pdf);
    try {
      await this.auditoria.transaccion(confirmacion.pedidoId, actor, async (tx) => {
        const vigente = await tx.proforma.findUnique({ where: { id }, select: { estado: true, pdfFirmadoUrl: true } });
        if (!vigente || vigente.estado !== EstadoProforma.FIRMADA || vigente.pdfFirmadoUrl) {
          throw new ConflictException('La confirmación cambió mientras se subía el PDF; revise y repita.');
        }
        await tx.proforma.update({ where: { id }, data: { pdfFirmadoUrl: almacenada.referencia } });
      });
    } catch (error) {
      await this.archivos.eliminar(almacenada.path).catch(() => undefined);
      throw error;
    }
    return this.proformas.obtener(id, TipoDocumentoComercial.CONFIRMACION);
  }
}
