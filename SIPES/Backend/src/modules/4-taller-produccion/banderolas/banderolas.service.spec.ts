import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { BanderolasService } from './banderolas.service';

const actor = { usuarioId: 'usr_rec' };
const REFERENCIA = { originalname: 'ref.png', buffer: Buffer.from('png'), size: 3, mimetype: 'image/png' } as Express.Multer.File;

function crearServicio(opciones: { cantidad?: number; preparacion?: { id: string; estado: string; partes: object[] } | null; anterior?: string | null } = {}) {
  const { cantidad = 2, preparacion = null, anterior = null } = opciones;
  const tx = {
    banderolaRegalo: { upsert: jest.fn().mockResolvedValue({}) },
    preparacionParte: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    regaloAcordado: { findFirst: jest.fn().mockResolvedValue(cantidad > 0 ? { cantidad } : null) },
    banderolaRegalo: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(anterior === null ? null : { referenciaUrl: anterior }),
    },
    preparacionProduccion: { findFirst: jest.fn().mockResolvedValue(preparacion) },
  };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  const archivos: any = {
    subirPreview: jest.fn().mockResolvedValue({ path: 'banderola/nueva.png', referencia: 'storage://nueva' }),
    eliminar: jest.fn().mockResolvedValue(undefined),
    firmar: jest.fn().mockResolvedValue({ url: 'https://firmada', expiraEnSegundos: 300 }),
  };
  return { prisma, tx, archivos, servicio: new BanderolasService(prisma, auditoria, archivos) };
}

describe('BanderolasService.guardar', () => {
  it('registra la referencia y el contenido de una banderola acordada, incluso después de aceptar la confirmación', async () => {
    const { tx, archivos, servicio } = crearServicio();

    await servicio.guardar('ped_1', 1, { contenido: 'Escudo y lema' }, REFERENCIA, actor);

    expect(archivos.subirPreview).toHaveBeenCalledWith('banderola', REFERENCIA);
    expect(tx.banderolaRegalo.upsert).toHaveBeenCalledWith({
      where: { pedidoId_numero: { pedidoId: 'ped_1', numero: 1 } },
      create: { pedidoId: 'ped_1', numero: 1, registradoPorId: 'usr_rec', contenido: 'Escudo y lema', referenciaUrl: 'storage://nueva' },
      update: { contenido: 'Escudo y lema', referenciaUrl: 'storage://nueva' },
    });
  });

  it('pide el contenido o la imagen', async () => {
    const { servicio } = crearServicio();

    await expect(servicio.guardar('ped_1', 1, {}, undefined, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('el número de banderola debe ser positivo y estar acordado', async () => {
    const { servicio } = crearServicio({ cantidad: 2 });

    await expect(servicio.guardar('ped_1', 0, { contenido: 'x' }, undefined, actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardar('ped_1', 3, { contenido: 'x' }, undefined, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('un pedido sin banderolas acordadas no admite referencias', async () => {
    const { servicio } = crearServicio({ cantidad: 0 });

    await expect(servicio.guardar('ped_1', 1, { contenido: 'x' }, REFERENCIA, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('un pedido inexistente responde 404', async () => {
    const { prisma, servicio } = crearServicio();
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.guardar('nada', 1, { contenido: 'x' }, undefined, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('con la preparación aprobada la referencia queda bloqueada', async () => {
    const { archivos, servicio } = crearServicio({ preparacion: { id: 'prep_1', estado: 'APROBADA', partes: [] } });

    await expect(servicio.guardar('ped_1', 1, { contenido: 'x' }, REFERENCIA, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(archivos.subirPreview).not.toHaveBeenCalled();
  });

  it('con la preparación en revisión hay que observarla antes de cambiar la imagen', async () => {
    const { archivos, servicio } = crearServicio({ preparacion: { id: 'prep_1', estado: 'PARA_REVISION', partes: [] } });

    await expect(servicio.guardar('ped_1', 1, { contenido: 'x' }, REFERENCIA, actor)).rejects.toThrow('obsérvela');
    expect(archivos.subirPreview).not.toHaveBeenCalled();
  });

  it('cambiar la imagen marca la parte de esa banderola para que Diseño la revise y no se apruebe una vista previa anterior', async () => {
    const { tx, servicio } = crearServicio({ preparacion: { id: 'prep_1', estado: 'OBSERVADA', partes: [] } });

    await servicio.guardar('ped_1', 2, {}, REFERENCIA, actor);

    expect(tx.preparacionParte.updateMany).toHaveBeenCalledWith({ where: { preparacionProduccionId: 'prep_1', banderolaNumero: 2 }, data: { pendienteVerificacion: true } });
  });

  it('cambiar solo el contenido no obliga a Diseño a revisar la parte', async () => {
    const { tx, servicio } = crearServicio({ preparacion: { id: 'prep_1', estado: 'BORRADOR', partes: [] } });

    await servicio.guardar('ped_1', 1, { contenido: 'Nuevo texto' }, undefined, actor);

    expect(tx.preparacionParte.updateMany).not.toHaveBeenCalled();
  });

  it('al reemplazar la imagen borra la anterior y si falla la transacción borra la nueva', async () => {
    const reemplazo = crearServicio({ anterior: 'storage://vieja' });
    await reemplazo.servicio.guardar('ped_1', 1, {}, REFERENCIA, actor);
    expect(reemplazo.archivos.eliminar).toHaveBeenCalledWith('storage://vieja');

    const fallo = crearServicio({ anterior: 'storage://vieja' });
    fallo.tx.banderolaRegalo.upsert.mockRejectedValue(new Error('falló'));
    await expect(fallo.servicio.guardar('ped_1', 1, {}, REFERENCIA, actor)).rejects.toThrow('falló');
    expect(fallo.archivos.eliminar).toHaveBeenCalledWith('storage://nueva');
    expect(fallo.archivos.eliminar).not.toHaveBeenCalledWith('storage://vieja');
  });
});

describe('BanderolasService.obtener y enlaceReferencia', () => {
  it('sin banderolas acordadas la lista queda vacía', async () => {
    const { servicio } = crearServicio({ cantidad: 0 });

    expect(await servicio.obtener('ped_1')).toEqual({ pedidoId: 'ped_1', cantidad: 0, banderolas: [] });
  });

  it('con banderolas acordadas muestra cada una en espera de su referencia', async () => {
    const { servicio } = crearServicio({ cantidad: 2 });

    const { banderolas } = await servicio.obtener('ped_1');

    expect(banderolas.map((banderola) => banderola.estado)).toEqual(['EN_ESPERA_DE_REFERENCIA', 'EN_ESPERA_DE_REFERENCIA']);
  });

  it('el enlace de la referencia exige que exista', async () => {
    const sin = crearServicio();
    await expect(sin.servicio.enlaceReferencia('ped_1', 1)).rejects.toBeInstanceOf(NotFoundException);

    const con = crearServicio({ anterior: 'storage://ref' });
    expect(await con.servicio.enlaceReferencia('ped_1', 1)).toEqual({ url: 'https://firmada', expiraEnSegundos: 300 });
  });
});
