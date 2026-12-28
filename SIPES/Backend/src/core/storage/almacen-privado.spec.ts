import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ProformaStorageService } from '../../modules/1-nucleo-comercial/comercial/proforma-storage.service';
import { TallerStorageService } from '../../modules/4-taller-produccion/taller-storage.service';
import { AlmacenPrivado } from './almacen-privado';

const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(32, 32)]);
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(32, 1)]);

function archivo(nombre: string, buffer: Buffer, mimetype = 'application/octet-stream') {
  return { originalname: nombre, mimetype, buffer, size: buffer.length } as Express.Multer.File;
}

function clienteFalso(opciones: { bucket?: any; errorSubida?: boolean; errorFirma?: boolean } = {}) {
  const almacen = {
    upload: jest.fn().mockResolvedValue({ error: opciones.errorSubida ? { message: 'caído' } : null }),
    createSignedUrl: jest.fn().mockResolvedValue(opciones.errorFirma ? { data: null, error: { message: 'caído' } } : { data: { signedUrl: 'https://firmada' }, error: null }),
    remove: jest.fn().mockResolvedValue({ error: null }),
  };
  const bucket = 'bucket' in opciones ? opciones.bucket : { public: false };
  return {
    almacen,
    cliente: {
      storage: {
        getBucket: jest.fn().mockResolvedValue(bucket ? { data: bucket, error: null } : { data: null, error: { message: 'no existe' } }),
        from: jest.fn().mockReturnValue(almacen),
      },
    },
  };
}

function conCliente<T extends object>(servicio: T, cliente: unknown): T {
  (((servicio as any).almacen) as any).cliente = cliente;
  return servicio;
}

describe('AlmacenPrivado', () => {
  const reglas = { extensiones: ['pdf'], tamanoMaximoBytes: 1024, descripcion: 'Solo PDF.' };
  const almacen = new AlmacenPrivado('SUPABASE_PROFORMAS_BUCKET', 'sipes-proformas', 'proformas');

  it('valida tamaño, extensión y firma real antes de aceptar un archivo', () => {
    expect(almacen.validar('a.pdf', PDF, PDF.length, reglas)).toBe('pdf');
    expect(() => almacen.validar('a.pdf', Buffer.alloc(0), 0, reglas)).toThrow(BadRequestException);
    expect(() => almacen.validar('a.pdf', PDF, 5000, reglas)).toThrow(BadRequestException);
    expect(() => almacen.validar('a.exe', PDF, PDF.length, reglas)).toThrow(/Solo PDF/);
    expect(() => almacen.validar('falso.pdf', Buffer.from('<html>no soy un pdf</html>'), 26, reglas)).toThrow(BadRequestException);
  });

  it('sin credenciales cualquier operación responde 503', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const sinConfigurar = new AlmacenPrivado('SUPABASE_PROFORMAS_BUCKET', 'sipes-proformas', 'proformas');

    await expect(sinConfigurar.subir('ped_1', 'pdf', PDF, 'application/pdf')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(sinConfigurar.firmar('storage://sipes-proformas/a.pdf', 60)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(sinConfigurar.eliminar('a.pdf')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rechaza referencias de otro bucket', () => {
    expect(() => almacen.pathDe('storage://otro/a.pdf')).toThrow(BadRequestException);
    expect(almacen.pathDe('storage://sipes-proformas/ped_1/a.pdf')).toBe('ped_1/a.pdf');
  });
});

describe('ProformaStorageService', () => {
  it('sube el PDF generado al bucket privado con ruta por pedido', async () => {
    const { cliente, almacen } = clienteFalso();
    const servicio = conCliente(new ProformaStorageService(), cliente);

    const resultado = await servicio.subirPdfGenerado('ped_1', PDF);

    expect(resultado.path).toMatch(/^ped_1\/proformas\/[0-9a-f]{32}\.pdf$/);
    expect(resultado.referencia).toBe(`storage://sipes-proformas/${resultado.path}`);
    expect(almacen.upload.mock.calls[0][2]).toMatchObject({ contentType: 'application/pdf', upsert: false });
  });

  it('el PDF firmado solo acepta PDF reales y el comprobante acepta PDF o imágenes', async () => {
    const { cliente } = clienteFalso();
    const servicio = conCliente(new ProformaStorageService(), cliente);

    await expect(servicio.subirPdfFirmado('ped_1', archivo('firmada.pdf', PNG))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subirPdfFirmado('ped_1', archivo('firmada.png', PNG))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subirPdfFirmado('ped_1', archivo('firmada.pdf', PDF))).resolves.toMatchObject({ path: expect.stringContaining('proformas-firmadas') });
    await expect(servicio.subirComprobante('ped_1', archivo('voucher.png', PNG, 'image/png'))).resolves.toMatchObject({ path: expect.stringContaining('comprobantes') });
    await expect(servicio.subirComprobante('ped_1', archivo('voucher.zip', PNG))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('responde 503 con bucket público, inexistente o con fallo al subir y al firmar', async () => {
    await expect(conCliente(new ProformaStorageService(), clienteFalso({ bucket: { public: true } }).cliente).subirPdfGenerado('p', PDF)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(conCliente(new ProformaStorageService(), clienteFalso({ bucket: null }).cliente).subirPdfGenerado('p', PDF)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(conCliente(new ProformaStorageService(), clienteFalso({ errorSubida: true }).cliente).subirPdfGenerado('p', PDF)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(conCliente(new ProformaStorageService(), clienteFalso({ errorFirma: true }).cliente).firmar('storage://sipes-proformas/a.pdf')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('TallerStorageService', () => {
  it('solo acepta previews de imagen livianos', async () => {
    const { cliente } = clienteFalso();
    const servicio = conCliente(new TallerStorageService(), cliente);
    const grande = Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)]);

    await expect(servicio.subirPreview('nesting', archivo('p.png', PNG, 'image/png'))).resolves.toMatchObject({ referencia: expect.stringContaining('storage://sipes-taller/nesting/') });
    await expect(servicio.subirPreview('nesting', archivo('p.tif', PNG))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subirPreview('nesting', archivo('p.png', grande, 'image/png'))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subirPreview('preparacion', archivo('p.png', Buffer.from('texto'), 'image/png'))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('elimina por referencia y rechaza la de otro bucket', async () => {
    const { cliente, almacen } = clienteFalso();
    const servicio = conCliente(new TallerStorageService(), cliente);

    await servicio.eliminar('storage://sipes-taller/preparacion/a.png');
    expect(almacen.remove).toHaveBeenCalledWith(['preparacion/a.png']);
    await expect(servicio.eliminar('storage://otro/a.png')).rejects.toBeInstanceOf(BadRequestException);
  });
});
