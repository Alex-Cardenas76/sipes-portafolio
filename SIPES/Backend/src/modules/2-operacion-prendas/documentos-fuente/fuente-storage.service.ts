import { BadRequestException, Injectable } from '@nestjs/common';
import { AlmacenPrivado, ReglasArchivo } from '../../../core/storage/almacen-privado';

const REGLAS_FUENTE: ReglasArchivo = {
  extensiones: ['pdf', 'xlsx', 'xls', 'csv', 'png', 'jpg', 'jpeg', 'webp'],
  tamanoMaximoBytes: 20 * 1024 * 1024,
  descripcion: 'Solo PDF, Excel, CSV o imágenes.',
};

@Injectable()
export class FuenteStorageService {
  private readonly almacen = new AlmacenPrivado('SUPABASE_FUENTES_BUCKET', 'sipes-fuentes', 'documentos');

  async subir(pedidoId: string, file: Express.Multer.File) {
    const extension = this.almacen.validar(file?.originalname ?? '', file?.buffer, file?.size, REGLAS_FUENTE);
    if (extension === 'xlsx' && !file.buffer.subarray(0, 2).equals(Buffer.from([0x50, 0x4b]))) {
      throw new BadRequestException('Excel XLSX inválido.');
    }
    if (extension === 'xls' && !file.buffer.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0]))) {
      throw new BadRequestException('Excel XLS inválido.');
    }
    return this.almacen.subir(pedidoId, extension, file.buffer, file.mimetype);
  }

  firmar(referencia: string) {
    return this.almacen.firmar(referencia, 60, { download: true });
  }

  limpiarNoRegistrado(path: string) {
    return this.almacen.eliminar(path);
  }
}
