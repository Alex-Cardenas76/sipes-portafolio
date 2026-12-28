import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { MockupStorageService } from '../../3-diseno/diseno/mockup-storage.service';
import { FuenteStorageService } from './fuente-storage.service';

const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(32, 32)]);
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(32, 1)]);

function archivo(nombre: string, mimetype: string, buffer: Buffer) {
  return { originalname: nombre, mimetype, buffer, size: buffer.length } as Express.Multer.File;
}

function clienteFalso(opciones: { bucket?: any; errorSubida?: boolean; errorFirma?: boolean } = {}) {
  const almacen = {
    upload: jest.fn().mockResolvedValue({ error: opciones.errorSubida ? { message: 'caído' } : null }),
    createSignedUrl: jest.fn().mockResolvedValue(
      opciones.errorFirma ? { data: null, error: { message: 'caído' } } : { data: { signedUrl: 'https://firmada' }, error: null },
    ),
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

function servicioFuentes(cliente: unknown) {
  const servicio = new FuenteStorageService();
  (servicio as any).almacen.cliente = cliente;
  return servicio;
}

function servicioMockups(cliente: unknown) {
  const servicio = new MockupStorageService();
  (servicio as any).almacen.cliente = cliente;
  return servicio;
}

describe('configuración de Storage', () => {
  const original = { url: process.env.SUPABASE_URL, clave: process.env.SUPABASE_SERVICE_ROLE_KEY };

  afterEach(() => {
    if (original.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = original.url;
    if (original.clave === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = original.clave;
  });

  it('con una sola de las dos variables el servicio no se construye', () => {
    process.env.SUPABASE_URL = 'https://proyecto.supabase.co';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(() => new FuenteStorageService()).toThrow(ServiceUnavailableException);
    expect(() => new MockupStorageService()).toThrow(ServiceUnavailableException);
  });

  it('con una URL inválida el servicio no se construye', () => {
    process.env.SUPABASE_URL = 'no-es-una-url';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'clave';

    expect(() => new FuenteStorageService()).toThrow(ServiceUnavailableException);
  });

  it('sin ninguna variable responde 503 al usar el almacenamiento', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const fuentes = new FuenteStorageService();
    const mockups = new MockupStorageService();

    await expect(fuentes.subir('ped_1', archivo('lista.pdf', 'application/pdf', PDF))).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(fuentes.firmar('storage://sipes-fuentes/ped_1/a.pdf')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(mockups.subir('ped_1', 'dis_1', archivo('a.png', 'image/png', PNG))).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('FuenteStorageService', () => {
  it('sube el archivo al bucket privado y devuelve una referencia estable', async () => {
    const { cliente, almacen } = clienteFalso();
    const resultado = await servicioFuentes(cliente).subir('ped_1', archivo('lista.pdf', 'application/pdf', PDF));

    expect(resultado.referencia).toBe(`storage://sipes-fuentes/${resultado.path}`);
    expect(resultado.path).toMatch(/^ped_1\/[0-9a-f]{32}\.pdf$/);
    expect(almacen.upload.mock.calls[0][2]).toMatchObject({ upsert: false });
  });

  it.each([
    ['el bucket no existe', null],
    ['el bucket es público', { public: true }],
  ])('rechaza con 503 si %s y no sube nada', async (_nombre, bucket) => {
    const { cliente, almacen } = clienteFalso({ bucket });

    await expect(servicioFuentes(cliente).subir('ped_1', archivo('lista.pdf', 'application/pdf', PDF))).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(almacen.upload).not.toHaveBeenCalled();
  });

  it('responde 503 cuando Storage falla al subir', async () => {
    const { cliente } = clienteFalso({ errorSubida: true });

    await expect(servicioFuentes(cliente).subir('ped_1', archivo('lista.pdf', 'application/pdf', PDF))).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rechaza con 400 un archivo vacío, de formato ajeno o con firma falsa antes de llamar a Storage', async () => {
    const { cliente } = clienteFalso();
    const servicio = servicioFuentes(cliente);

    await expect(servicio.subir('ped_1', archivo('lista.pdf', 'application/pdf', Buffer.alloc(0)))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subir('ped_1', archivo('virus.exe', 'application/octet-stream', PDF))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subir('ped_1', archivo('falso.pdf', 'application/pdf', Buffer.from('no es un pdf de verdad')))).rejects.toBeInstanceOf(BadRequestException);
    expect(cliente.storage.getBucket).not.toHaveBeenCalled();
  });

  it('firma la descarga con vigencia corta', async () => {
    const { cliente, almacen } = clienteFalso();
    const firma = await servicioFuentes(cliente).firmar('storage://sipes-fuentes/ped_1/a.pdf');

    expect(firma).toEqual({ url: 'https://firmada', expiraEnSegundos: 60 });
    expect(almacen.createSignedUrl.mock.calls[0][0]).toBe('ped_1/a.pdf');
  });

  it('responde 503 si Storage no puede firmar y 400 si la referencia es de otro bucket', async () => {
    const { cliente } = clienteFalso({ errorFirma: true });
    const servicio = servicioFuentes(cliente);

    await expect(servicio.firmar('storage://sipes-fuentes/ped_1/a.pdf')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(servicio.firmar('storage://otro-bucket/ped_1/a.pdf')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('limpiarNoRegistrado elimina el objeto indicado', async () => {
    const { cliente, almacen } = clienteFalso();

    await servicioFuentes(cliente).limpiarNoRegistrado('ped_1/a.pdf');

    expect(almacen.remove).toHaveBeenCalledWith(['ped_1/a.pdf']);
  });
});

describe('MockupStorageService', () => {
  it('sube la imagen y devuelve la referencia', async () => {
    const { cliente } = clienteFalso();
    const resultado = await servicioMockups(cliente).subir('ped_1', 'dis_1', archivo('a.png', 'image/png', PNG));

    expect(resultado.referencia).toBe(`storage://sipes-mockups/${resultado.path}`);
  });

  it('responde 503 con bucket público, inexistente o con fallo al subir y al firmar', async () => {
    const imagen = archivo('a.png', 'image/png', PNG);

    await expect(servicioMockups(clienteFalso({ bucket: { public: true } }).cliente).subir('p', 'd', imagen)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(servicioMockups(clienteFalso({ bucket: null }).cliente).subir('p', 'd', imagen)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(servicioMockups(clienteFalso({ errorSubida: true }).cliente).subir('p', 'd', imagen)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(servicioMockups(clienteFalso({ errorFirma: true }).cliente).firmar('storage://sipes-mockups/p/d/a.png')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('rechaza con 400 un tipo MIME o una firma que no corresponden a una imagen', async () => {
    const servicio = servicioMockups(clienteFalso().cliente);

    await expect(servicio.subir('p', 'd', archivo('a.png', 'application/pdf', PNG))).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.subir('p', 'd', archivo('a.png', 'image/png', Buffer.from('texto plano')))).rejects.toBeInstanceOf(BadRequestException);
  });
});
