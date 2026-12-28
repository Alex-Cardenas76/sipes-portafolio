import { Injectable } from '@nestjs/common';
import { AlmacenPrivado, ReglasArchivo } from '../../../core/storage/almacen-privado';

const REGLAS_PDF: ReglasArchivo = { extensiones: ['pdf'], tamanoMaximoBytes: 10 * 1024 * 1024, descripcion: 'Solo se admite PDF.' };
const REGLAS_CAPTURA_FIRMA: ReglasArchivo = {
  extensiones: ['pdf', 'png', 'jpg', 'jpeg', 'webp'],
  tamanoMaximoBytes: 10 * 1024 * 1024,
  descripcion: 'Solo PDF, PNG, JPG o WEBP.',
};
const REGLAS_COMPROBANTE: ReglasArchivo = {
  extensiones: ['pdf', 'png', 'jpg', 'jpeg', 'webp'],
  tamanoMaximoBytes: 10 * 1024 * 1024,
  descripcion: 'Solo PDF, PNG, JPG o WEBP.',
};

@Injectable()
export class ProformaStorageService {
  private readonly almacen = new AlmacenPrivado('SUPABASE_PROFORMAS_BUCKET', 'sipes-proformas', 'proformas');

  subirPdfGenerado(pedidoId: string, contenido: Buffer) {
    return this.almacen.subir(`${pedidoId}/proformas`, 'pdf', contenido, 'application/pdf');
  }

  async subirPdfEmitido(pedidoId: string, archivo: Express.Multer.File) {
    this.almacen.validar(archivo?.originalname ?? '', archivo?.buffer, archivo?.size, REGLAS_PDF);
    return this.subirPdfGenerado(pedidoId, archivo.buffer);
  }

  async subirPdfFirmado(pedidoId: string, archivo: Express.Multer.File) {
    const extension = this.almacen.validar(archivo?.originalname ?? '', archivo?.buffer, archivo?.size, REGLAS_PDF);
    return this.almacen.subir(`${pedidoId}/proformas-firmadas`, extension, archivo.buffer, 'application/pdf');
  }

  async subirCapturaFirma(pedidoId: string, archivo: Express.Multer.File) {
    const extension = this.almacen.validar(archivo?.originalname ?? '', archivo?.buffer, archivo?.size, REGLAS_CAPTURA_FIRMA);
    return this.almacen.subir(`${pedidoId}/confirmaciones-firmadas`, extension, archivo.buffer, archivo.mimetype);
  }

  async subirComprobante(pedidoId: string, archivo: Express.Multer.File) {
    const extension = this.almacen.validar(archivo?.originalname ?? '', archivo?.buffer, archivo?.size, REGLAS_COMPROBANTE);
    return this.almacen.subir(`${pedidoId}/comprobantes`, extension, archivo.buffer, archivo.mimetype);
  }

  firmar(referencia: string) {
    return this.almacen.firmar(referencia, 120);
  }

  eliminar(path: string) {
    return this.almacen.eliminar(path);
  }
}
