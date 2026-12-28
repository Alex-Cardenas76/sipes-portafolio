import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PreparacionService } from './preparacion.service';
import { partesHeredadas } from './partes-heredadas';

const disenador = { usuarioId: 'usr_dis' };
const tela = { id: 'tela_win', codigo: 'WIN_FRESH', etiqueta: 'Win Fresh' };
const PREVIEW = { originalname: 'p.png', buffer: Buffer.from('png'), size: 3, mimetype: 'image/png' } as Express.Multer.File;

const parteAnterior = (numero: number, extra: Record<string, unknown> = {}) => ({
  id: `ant_${numero}`,
  numero,
  tipo: 'TELA',
  telaValorId: tela.id,
  anchoCm: 178,
  largoCm: 300 + numero,
  imagenPreviewUrl: `storage://anterior/${numero}`,
  banderolaNumero: null,
  ...extra,
});

describe('partesHeredadas', () => {
  it('copia las medidas y la tela, y deja la parte pendiente de verificación con su origen', () => {
    const copia = partesHeredadas('prep_2', parteAnterior(2));

    expect(copia).toMatchObject({
      preparacionProduccionId: 'prep_2',
      numero: 2,
      tipo: 'TELA',
      telaValorId: 'tela_win',
      anchoCm: 178,
      largoCm: 302,
      heredadaDeParteId: 'ant_2',
      pendienteVerificacion: true,
    });
  });

  it('comparte la vista previa de la parte original, que no se debe borrar del almacenamiento', () => {
    expect(partesHeredadas('prep_2', parteAnterior(1))).toMatchObject({ imagenPreviewUrl: 'storage://anterior/1', imagenPreviewCompartida: true });
  });

  it('una parte sin vista previa no comparte nada', () => {
    expect(partesHeredadas('prep_2', parteAnterior(1, { imagenPreviewUrl: null }))).toMatchObject({ imagenPreviewUrl: null, imagenPreviewCompartida: false });
  });

  it('una parte de RIB conserva que no lleva tela', () => {
    expect(partesHeredadas('prep_2', parteAnterior(3, { tipo: 'RIB', telaValorId: null }))).toMatchObject({ tipo: 'RIB', telaValorId: null });
  });
});

function entornoCrear(anterior: object | null, estadoPedido = 'EN_DISENO') {
  const tx: any = {
    bloquePedido: {
      findMany: jest.fn().mockResolvedValue([
        { tipo: 'DISENO', versiones: [{ id: 'vd2', numero: 2 }] },
        { tipo: 'LISTA', versiones: [{ id: 'vl2', numero: 2 }] },
      ]),
    },
    preparacionProduccion: {
      aggregate: jest.fn().mockResolvedValue({ _max: { numero: 1 } }),
      findFirst: jest.fn().mockResolvedValue(anterior),
      create: jest.fn().mockResolvedValue({ id: 'prep_2' }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    preparacionParte: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = { pedido: { findUnique: jest.fn().mockResolvedValue({ estado: estadoPedido }) } };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  const servicio = new PreparacionService(prisma, auditoria, {} as any, {} as any);
  jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);
  return { tx, servicio };
}

describe('PreparacionService.crear tras una reapertura', () => {
  it('sin una preparación invalidada anterior crea la preparación vacía', async () => {
    const { tx, servicio } = entornoCrear(null);

    await servicio.crear('ped_1', disenador);

    expect(tx.preparacionProduccion.create.mock.calls[0][0].data).toMatchObject({ numero: 2, heredaDeId: null, versionBloqueDisenoId: 'vd2', versionBloqueListaId: 'vl2' });
    expect(tx.preparacionParte.create).not.toHaveBeenCalled();
  });

  it('conserva las partes técnicas de la preparación invalidada como pendientes de verificación', async () => {
    const { tx, servicio } = entornoCrear({ id: 'prep_1', partes: [parteAnterior(1), parteAnterior(2)] });

    await servicio.crear('ped_1', disenador);

    expect(tx.preparacionProduccion.create.mock.calls[0][0].data.heredaDeId).toBe('prep_1');
    const copias = tx.preparacionParte.create.mock.calls.map(([argumentos]: any) => argumentos.data);
    expect(copias).toHaveLength(2);
    expect(copias.every((copia: any) => copia.pendienteVerificacion && copia.preparacionProduccionId === 'prep_2')).toBe(true);
    expect(copias.map((copia: any) => copia.heredadaDeParteId)).toEqual(['ant_1', 'ant_2']);
  });

  it('busca solo la última preparación invalidada con partes, en formato por partes', async () => {
    const { tx, servicio } = entornoCrear(null);

    await servicio.crear('ped_1', disenador);

    expect(tx.preparacionProduccion.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { pedidoId: 'ped_1', formato: 'PARTES', estado: 'INVALIDADA', partes: { some: {} } },
        orderBy: { numero: 'desc' },
      }),
    );
  });

  it('la preparación nueva nace en borrador: no recupera ninguna aprobación', async () => {
    const { tx, servicio } = entornoCrear({ id: 'prep_1', partes: [parteAnterior(1)] });

    await servicio.crear('ped_1', disenador);

    expect(tx.preparacionProduccion.create.mock.calls[0][0].data).not.toHaveProperty('estado');
    expect(tx.preparacionProduccion.create.mock.calls[0][0].data).not.toHaveProperty('revisadoPorId');
  });

  it('la preparación nueva empieza sin enlaces y la anterior conserva los suyos', async () => {
    const anterior = {
      id: 'prep_1',
      enlaceCorel: 'https://drive.google.com/file/d/cdr/view',
      enlaceZipTiff: 'https://drive.google.com/file/d/zip/view',
      partes: [parteAnterior(1)],
    };
    const { tx, servicio } = entornoCrear(anterior);

    await servicio.crear('ped_1', disenador);

    const datos = tx.preparacionProduccion.create.mock.calls[0][0].data;
    expect(datos).not.toHaveProperty('enlaceCorel');
    expect(datos).not.toHaveProperty('enlaceZipTiff');
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
    expect(tx.preparacionProduccion.updateMany).not.toHaveBeenCalled();
  });

  it('solo se crea con el pedido en diseño: tras una reapertura hay que volver a aceptar antes', async () => {
    const { tx, servicio } = entornoCrear(null, 'EN_RECOLECCION');

    await expect(servicio.crear('ped_1', disenador)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.preparacionProduccion.create).not.toHaveBeenCalled();
  });
});

function entornoPartes(partes: Array<Record<string, unknown>>, estado = 'BORRADOR') {
  const preparacion: any = {
    id: 'prep_2',
    pedidoId: 'ped_1',
    numero: 2,
    estado,
    formato: 'PARTES',
    enlaceCorel: 'https://drive.google.com/file/d/ejemplo/view',
    partes,
    detalles: [],
    versionBloqueListaId: 'vl2',
    versionBloqueDisenoId: 'vd2',
    versionBloqueDiseno: { id: 'vd2', numero: 2 },
    versionBloqueLista: { id: 'vl2', numero: 2 },
  };
  const tx: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'prep_2' }]),
    preparacionParte: {
      aggregate: jest.fn().mockResolvedValue({ _max: { numero: partes.length } }),
      update: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn().mockResolvedValue({ id: partes[partes.length - 1]?.id }),
      delete: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    preparacionProduccion: { update: jest.fn().mockResolvedValue({}) },
    pedido: { findUnique: jest.fn().mockResolvedValue({ codigo: 'SUB-000001' }) },
    usuario: { findMany: jest.fn().mockResolvedValue([]) },
    notificacion: { createMany: jest.fn() },
  };
  const prisma: any = {
    preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(preparacion) },
    pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_DISENO', telaValor: tela }) },
    regaloAcordado: { findFirst: jest.fn().mockResolvedValue(null) },
    banderolaRegalo: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn().mockResolvedValue(null) },
    valorAtributo: { findMany: jest.fn().mockResolvedValue([tela]) },
    tipoProducto: { findMany: jest.fn().mockResolvedValue([]) },
    versionBloque: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'vl2', contenido: { datos: { grupos: [{ producto: { codigo: 'CAMISETA' }, participantes: [{ prendas: [{ diseno: { id: 'dis_1', nombre: 'Principal' }, excepciones: [] }] }] }] } } },
        { id: 'vd2', contenido: { datos: { disenos: [{ id: 'dis_1', configuracion: [{ atributoCodigo: 'TELA', valorId: tela.id, valorCodigo: tela.codigo, valorEtiqueta: tela.etiqueta }] }] } } },
      ]),
    },
  };
  const archivos: any = {
    subirPreview: jest.fn().mockResolvedValue({ path: 'preparacion/nueva.png', referencia: 'storage://nueva' }),
    eliminar: jest.fn().mockResolvedValue(undefined),
  };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  const servicio = new PreparacionService(prisma, auditoria, { notificar: jest.fn() } as any, archivos);
  return { tx, archivos, servicio, preparacion };
}

const heredada = (id: string, numero: number, extra: Record<string, unknown> = {}) => ({
  id,
  numero,
  tipo: 'TELA',
  telaValorId: tela.id,
  anchoCm: 178,
  largoCm: 300,
  imagenPreviewUrl: `storage://anterior/${numero}`,
  imagenPreviewCompartida: true,
  heredadaDeParteId: `ant_${numero}`,
  pendienteVerificacion: true,
  ...extra,
});

describe('PreparacionService.guardarParte sobre una parte heredada', () => {
  const dto = { tipo: 'TELA' as const, telaValorId: tela.id, anchoCm: 180, largoCm: 320 };

  it('corregirla la verifica', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1)]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.guardarParte('prep_2', 'p1', dto, undefined, disenador);

    expect(tx.preparacionParte.update.mock.calls[0][0].data).toMatchObject({ pendienteVerificacion: false, anchoCm: 180, largoCm: 320 });
  });

  it('con una vista previa nueva deja de compartir la original y no la borra del almacenamiento', async () => {
    const { tx, archivos, servicio } = entornoPartes([heredada('p1', 1)]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.guardarParte('prep_2', 'p1', dto, PREVIEW, disenador);

    expect(tx.preparacionParte.update.mock.calls[0][0].data).toMatchObject({ imagenPreviewUrl: 'storage://nueva', imagenPreviewCompartida: false });
    expect(archivos.eliminar).not.toHaveBeenCalled();
  });

  it('al reemplazar una vista previa propia sí borra la anterior', async () => {
    const { archivos, servicio } = entornoPartes([heredada('p1', 1, { imagenPreviewCompartida: false, heredadaDeParteId: null, pendienteVerificacion: false })]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.guardarParte('prep_2', 'p1', dto, PREVIEW, disenador);

    expect(archivos.eliminar).toHaveBeenCalledWith('storage://anterior/1');
  });
});

describe('PreparacionService.verificarParte', () => {
  it('confirma una parte heredada sin cambiar sus medidas', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1)]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.verificarParte('prep_2', 'p1', disenador);

    expect(tx.preparacionParte.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { pendienteVerificacion: false } });
  });

  it('una parte que ya está verificada no se toca', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1, { pendienteVerificacion: false })]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.verificarParte('prep_2', 'p1', disenador);

    expect(tx.preparacionParte.update).not.toHaveBeenCalled();
  });

  it('una parte de otra preparación responde 404', async () => {
    const { servicio } = entornoPartes([heredada('p1', 1)]);

    await expect(servicio.verificarParte('prep_2', 'ajena', disenador)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('no verifica en una preparación que ya está en revisión o aprobada', async () => {
    const { servicio } = entornoPartes([heredada('p1', 1)], 'APROBADA');

    await expect(servicio.verificarParte('prep_2', 'p1', disenador)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('PreparacionService.eliminarParte con vista previa compartida', () => {
  it('elimina la parte pero deja el archivo de la preparación anterior', async () => {
    const { tx, archivos, servicio } = entornoPartes([heredada('p1', 1)]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.eliminarParte('prep_2', 'p1', disenador);

    expect(tx.preparacionParte.delete).toHaveBeenCalledWith({ where: { id: 'p1' } });
    expect(archivos.eliminar).not.toHaveBeenCalled();
  });
});

describe('PreparacionService.enviarRevision con partes heredadas', () => {
  it('no envía mientras haya partes sin verificar ni corregir', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1), heredada('p2', 2)]);

    await expect(servicio.enviarRevision('prep_2', disenador)).rejects.toThrow('Confirme que revisó las 2 partes heredadas');
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
  });

  it('el mensaje habla en singular con una sola parte', async () => {
    const { servicio } = entornoPartes([heredada('p1', 1)]);

    await expect(servicio.enviarRevision('prep_2', disenador)).rejects.toThrow('Confirme que revisó la parte heredada');
  });

  it('no envía una parte que usa una tela que ya no está en el pedido', async () => {
    const { servicio } = entornoPartes([heredada('p1', 1, { pendienteVerificacion: false, telaValorId: 'tela_vieja' })]);

    await expect(servicio.enviarRevision('prep_2', disenador)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('envía a revisión cuando todas las partes heredadas ya fueron verificadas', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1, { pendienteVerificacion: false })]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.enviarRevision('prep_2', disenador);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('PARA_REVISION');
  });
});

describe('PreparacionService.enviarRevision con la confirmación general del diseñador', () => {
  it('con la confirmación envía a revisión y da por revisadas todas las partes heredadas pendientes', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1), heredada('p2', 2)]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.enviarRevision('prep_2', disenador, true);

    expect(tx.preparacionParte.updateMany).toHaveBeenCalledWith({ where: { preparacionProduccionId: 'prep_2', pendienteVerificacion: true }, data: { pendienteVerificacion: false } });
    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('PARA_REVISION');
  });

  it('sin partes pendientes no toca las partes', async () => {
    const { tx, servicio } = entornoPartes([heredada('p1', 1, { pendienteVerificacion: false })]);
    jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);

    await servicio.enviarRevision('prep_2', disenador, true);

    expect(tx.preparacionParte.updateMany).not.toHaveBeenCalled();
  });
});
