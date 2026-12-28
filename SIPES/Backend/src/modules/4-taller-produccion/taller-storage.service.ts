import { Injectable } from '@nestjs/common';
import { AlmacenPrivado, ReglasArchivo } from '../../core/storage/almacen-privado';

const REGLAS_PREVIEW: ReglasArchivo = {
  extensiones: ['png', 'jpg', 'jpeg', 'webp'],
  tamanoMaximoBytes: 3 * 1024 * 1024,
  descripcion: 'El preview debe ser PNG, JPG o WEBP liviano.',
};

@Injectable()
export class TallerStorageService {
  private readonly almacen = new AlmacenPrivado('SUPABASE_TALLER_BUCKET', 'sipes-taller', 'taller');

  async subirPreview(carpeta: 'preparacion' | 'nesting' | 'banderola', archivo: Express.Multer.File) {
    const extension = this.almacen.validar(archivo?.originalname ?? '', archivo?.buffer, archivo?.size, REGLAS_PREVIEW);
    return this.almacen.subir(carpeta, extension, archivo.buffer, archivo.mimetype);
  }

  firmar(referencia: string) {
    return this.almacen.firmar(referencia, 300);
  }

  async eliminar(referencia: string) {
    return this.almacen.eliminar(this.almacen.pathDe(referencia));
  }
}
