import { BadRequestException, Injectable } from '@nestjs/common';
import { AlmacenPrivado, ReglasArchivo } from '../../../core/storage/almacen-privado';

const REGLAS_MOCKUP: ReglasArchivo = {
  extensiones: ['png', 'jpg', 'jpeg', 'webp'],
  tamanoMaximoBytes: 10 * 1024 * 1024,
  descripcion: 'El mockup debe ser PNG, JPG, JPEG o WEBP.',
};
const MIME_PERMITIDOS = ['image/png', 'image/jpeg', 'image/webp'];

@Injectable()
export class MockupStorageService {
  private readonly almacen = new AlmacenPrivado('SUPABASE_MOCKUPS_BUCKET', 'sipes-mockups', 'mockups');

  async subir(pedidoId: string, disenoId: string, file: Express.Multer.File) {
    const extension = this.almacen.validar(file?.originalname ?? '', file?.buffer, file?.size, REGLAS_MOCKUP);
    if (!MIME_PERMITIDOS.includes(file.mimetype)) {
      throw new BadRequestException('El tipo MIME de la imagen no está permitido.');
    }
    return this.almacen.subir(`${pedidoId}/${disenoId}`, extension, file.buffer, file.mimetype, { cacheControl: '3600' });
  }

  firmar(referencia: string) {
    return this.almacen.firmar(referencia, 300);
  }

  eliminar(referencia: string) {
    return this.almacen.eliminar(this.almacen.pathDe(referencia));
  }
}
