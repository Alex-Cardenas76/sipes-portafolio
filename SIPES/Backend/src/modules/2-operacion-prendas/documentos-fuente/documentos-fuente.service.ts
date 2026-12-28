import { Injectable, NotFoundException } from '@nestjs/common';
import { TipoDocumentoFuente } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { sanitizarTexto } from '../../../core/utils/sanitizar-texto';
import { FuenteStorageService } from './fuente-storage.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

@Injectable()
export class DocumentosFuenteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly archivos: FuenteStorageService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async guardar(pedidoId: string, file: Express.Multer.File, guardadoPorId: string, nota?: string) {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id: pedidoId },
      select: { id: true },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado.');

    const extension = file.originalname.split('.').pop()?.toLowerCase();
    const tipo = extension === 'pdf' ? TipoDocumentoFuente.PDF
      : ['xlsx', 'xls', 'csv'].includes(extension ?? '') ? TipoDocumentoFuente.EXCEL
      : TipoDocumentoFuente.IMAGEN;
    const almacenado = await this.archivos.subir(pedidoId, file);
    try {
      return await this.auditoria.transaccion(pedidoId, { usuarioId: guardadoPorId }, (tx) => {
        return tx.documentoFuentePedido.create({
          data: {
            pedidoId, tipo,
            nombreOriginal: sanitizarTexto(file.originalname),
            archivoUrl: almacenado.referencia,
            mimeType: file.mimetype,
            nota: sanitizarTexto(nota),
            guardadoPorId,
          },
          select: { id: true, pedidoId: true, tipo: true, nombreOriginal: true, guardadoEn: true },
        });
      });
    } catch (error) {
      await this.archivos.limpiarNoRegistrado(almacenado.path).catch(() => undefined);
      throw error;
    }
  }

  async listar(pedidoId: string) {
    return this.prisma.documentoFuentePedido.findMany({
      where: { pedidoId },
      orderBy: [{ guardadoEn: 'desc' }, { id: 'desc' }],
      select: { id: true, pedidoId: true, tipo: true, nombreOriginal: true, mimeType: true, nota: true, guardadoEn: true, guardadoPor: { select: { id: true, nombre: true } } },
    });
  }

  async enlaceDescarga(pedidoId: string, id: string) {
    const documento = await this.prisma.documentoFuentePedido.findFirst({
      where: { id, pedidoId }, select: { archivoUrl: true },
    });
    if (!documento) throw new NotFoundException('Documento no encontrado en el pedido.');
    return this.archivos.firmar(documento.archivoUrl);
  }
}
