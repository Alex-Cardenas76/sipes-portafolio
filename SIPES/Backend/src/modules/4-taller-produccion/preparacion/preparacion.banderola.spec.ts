import { BadRequestException, ConflictException } from '@nestjs/common';
import { PreparacionService } from './preparacion.service';

const tela = { id: 'tela_win', codigo: 'WIN_FRESH', etiqueta: 'Win Fresh' };
const disenador = { usuarioId: 'usr_dis' };
const PREVIEW = { originalname: 'p.png', buffer: Buffer.from('png'), size: 3, mimetype: 'image/png' } as Express.Multer.File;

const parteTela = { id: 'pt', numero: 1, tipo: 'TELA', telaValorId: tela.id, anchoCm: 178, largoCm: 300, imagenPreviewUrl: 'storage://tela', pendienteVerificacion: false, banderolaNumero: null, imagenPreviewCompartida: false };
const parteBanderola = (numero: number, extra: Record<string, unknown> = {}) => ({
  id: `pb${numero}`,
  numero: numero + 1,
  tipo: 'BANDEROLA',
  telaValorId: null,
  anchoCm: 180,
  largoCm: 100,
  imagenPreviewUrl: `storage://banderola/${numero}`,
  pendienteVerificacion: false,
  banderolaNumero: numero,
  imagenPreviewCompartida: false,
  ...extra,
});

interface Opciones {
  partes?: Array<Record<string, unknown>>;
  banderolasAcordadas?: number;
  referencias?: number[];
  estado?: string;
  enlaceCorel?: string | null;
}

function crearEntorno({ partes = [parteTela], banderolasAcordadas = 0, referencias = [], estado = 'BORRADOR', enlaceCorel = 'https://drive.google.com/file/d/ejemplo/view' }: Opciones = {}) {
  const preparacion: any = {
    id: 'prep_1',
    pedidoId: 'ped_1',
    numero: 1,
    estado,
    formato: 'PARTES',
    enlaceCorel,
    enlaceZipTiff: null,
    partes,
    detalles: [],
    versionBloqueListaId: 'vl',
    versionBloqueDisenoId: 'vd',
    versionBloqueDiseno: { id: 'vd', numero: 1 },
    versionBloqueLista: { id: 'vl', numero: 1 },
  };
  const tx: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'prep_1' }]),
    preparacionParte: {
      aggregate: jest.fn().mockResolvedValue({ _max: { numero: partes.length } }),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    preparacionProduccion: { update: jest.fn().mockResolvedValue({}) },
    pedido: { findUnique: jest.fn().mockResolvedValue({ codigo: 'SUB-000001' }) },
  };
  const prisma: any = {
    preparacionProduccion: { findUnique: jest.fn().mockResolvedValue(preparacion) },
    pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_DISENO' }) },
    valorAtributo: { findMany: jest.fn().mockResolvedValue([tela]) },
    tipoProducto: { findMany: jest.fn().mockResolvedValue([]) },
    versionBloque: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'vl', contenido: { datos: { grupos: [{ producto: { codigo: 'CAMISETA' }, participantes: [{ prendas: [{ diseno: { id: 'dis_1', nombre: 'Principal' }, excepciones: [] }] }] }] } } },
        { id: 'vd', contenido: { datos: { disenos: [{ id: 'dis_1', configuracion: [{ atributoCodigo: 'TELA', valorId: tela.id, valorCodigo: tela.codigo, valorEtiqueta: tela.etiqueta }] }] } } },
      ]),
    },
    regaloAcordado: { findFirst: jest.fn().mockResolvedValue(banderolasAcordadas > 0 ? { cantidad: banderolasAcordadas } : null) },
    banderolaRegalo: {
      findMany: jest.fn().mockResolvedValue(referencias.map((numero) => ({ numero, contenido: null, referenciaUrl: `storage://ref/${numero}` }))),
      findUnique: jest.fn(({ where }: { where: { pedidoId_numero: { numero: number } } }) =>
        Promise.resolve(referencias.includes(where.pedidoId_numero.numero) ? { referenciaUrl: 'storage://ref' } : null),
      ),
    },
  };
  const archivos: any = { subirPreview: jest.fn().mockResolvedValue({ path: 'p', referencia: 'storage://nueva' }), eliminar: jest.fn().mockResolvedValue(undefined) };
  const auditoria: any = { transaccion: jest.fn((_pedido: string, _actor: unknown, operar: (t: unknown) => unknown) => operar(tx)) };
  const servicio = new PreparacionService(prisma, auditoria, { notificar: jest.fn() } as any, archivos);
  jest.spyOn(servicio, 'obtener').mockResolvedValue({} as never);
  return { tx, prisma, servicio };
}

describe('PreparacionService.guardarParte con banderolas', () => {
  const dto = { tipo: 'BANDEROLA' as const, banderolaNumero: 1 };

  it('registra la parte de la banderola con 180 x 100 cm, sin tela y con su número', async () => {
    const { tx, servicio } = crearEntorno({ banderolasAcordadas: 1, referencias: [1] });

    await servicio.guardarParte('prep_1', undefined, dto, PREVIEW, disenador);

    expect(tx.preparacionParte.create.mock.calls[0][0].data).toMatchObject({ tipo: 'BANDEROLA', banderolaNumero: 1, telaValorId: null, anchoCm: 180, largoCm: 100 });
  });

  it('ignora las medidas que envíe el cliente: la banderola de regalo es fija', async () => {
    const { tx, servicio } = crearEntorno({ banderolasAcordadas: 1, referencias: [1] });

    await servicio.guardarParte('prep_1', undefined, { ...dto, anchoCm: 300, largoCm: 200 }, PREVIEW, disenador);

    expect(tx.preparacionParte.create.mock.calls[0][0].data).toMatchObject({ anchoCm: 180, largoCm: 100 });
  });

  it('mientras Recepción no suba la referencia la banderola está en espera y Diseño no la prepara', async () => {
    const { servicio } = crearEntorno({ banderolasAcordadas: 1, referencias: [] });

    await expect(servicio.guardarParte('prep_1', undefined, dto, PREVIEW, disenador)).rejects.toThrow('en espera de la referencia');
  });

  it('exige el número de banderola y que esté acordada', async () => {
    const { servicio } = crearEntorno({ banderolasAcordadas: 1, referencias: [1] });

    await expect(servicio.guardarParte('prep_1', undefined, { tipo: 'BANDEROLA' }, PREVIEW, disenador)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardarParte('prep_1', undefined, { ...dto, banderolaNumero: 2 }, PREVIEW, disenador)).rejects.toBeInstanceOf(ConflictException);
  });

  it('una banderola tiene una sola parte', async () => {
    const { servicio } = crearEntorno({ partes: [parteTela, parteBanderola(1)], banderolasAcordadas: 1, referencias: [1] });

    await expect(servicio.guardarParte('prep_1', undefined, dto, PREVIEW, disenador)).rejects.toThrow('ya tiene su parte');
  });

  it('las partes de tela y RIB siguen exigiendo sus medidas y no admiten número de banderola', async () => {
    const { servicio } = crearEntorno();

    await expect(servicio.guardarParte('prep_1', undefined, { tipo: 'TELA', telaValorId: tela.id }, undefined, disenador)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardarParte('prep_1', undefined, { tipo: 'RIB', anchoCm: 125, largoCm: 391, banderolaNumero: 1 }, undefined, disenador)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('una parte no se convierte en banderola ni al revés', async () => {
    const { servicio } = crearEntorno({ partes: [parteTela, parteBanderola(1)], banderolasAcordadas: 1, referencias: [1] });

    await expect(servicio.guardarParte('prep_1', 'pt', dto, undefined, disenador)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardarParte('prep_1', 'pb1', { tipo: 'TELA', telaValorId: tela.id, anchoCm: 100, largoCm: 100 }, undefined, disenador)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('corregir la parte de la banderola la da por verificada', async () => {
    const { tx, servicio } = crearEntorno({ partes: [parteTela, parteBanderola(1, { pendienteVerificacion: true })], banderolasAcordadas: 1, referencias: [1] });

    await servicio.guardarParte('prep_1', 'pb1', dto, PREVIEW, disenador);

    expect(tx.preparacionParte.update.mock.calls[0][0].data).toMatchObject({ pendienteVerificacion: false, banderolaNumero: 1 });
  });
});

describe('PreparacionService.enviarRevision y aprobar con banderolas', () => {
  it('sin banderola acordada no se aplica ninguna validación de banderola', async () => {
    const { tx, servicio } = crearEntorno();

    await servicio.enviarRevision('prep_1', disenador);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('PARA_REVISION');
  });

  it('se envía con el enlace del CDR y sin el ZIP, que es opcional', async () => {
    const { tx, servicio } = crearEntorno({ enlaceCorel: 'https://drive.google.com/file/d/cdr/view' });

    await servicio.enviarRevision('prep_1', disenador);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('PARA_REVISION');
  });

  it('no se envía sin el enlace del CDR', async () => {
    const { tx, servicio } = crearEntorno({ enlaceCorel: null });

    await expect(servicio.enviarRevision('prep_1', disenador)).rejects.toThrow('enlace de CorelDRAW');
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
  });

  it('no se envía si alguna parte no tiene vista previa', async () => {
    const { tx, servicio } = crearEntorno({ partes: [{ ...parteTela, imagenPreviewUrl: null }] });

    await expect(servicio.enviarRevision('prep_1', disenador)).rejects.toThrow('vista previa');
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
  });

  it('no se envía mientras falte la referencia de Recepción o la parte de Diseño, e indica qué falta', async () => {
    const { tx, servicio } = crearEntorno({ banderolasAcordadas: 2, referencias: [1] });

    const error = await servicio.enviarRevision('prep_1', disenador).catch((e: BadRequestException) => e);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).message).toContain('Falta la parte de preparación de la banderola 1.');
    expect((error as BadRequestException).message).toContain('Falta la referencia del cliente de la banderola 2.');
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
  });

  it('se envía cuando cada banderola tiene su referencia y su parte con vista previa', async () => {
    const { tx, servicio } = crearEntorno({ partes: [parteTela, parteBanderola(1), parteBanderola(2)], banderolasAcordadas: 2, referencias: [1, 2] });

    await servicio.enviarRevision('prep_1', disenador);

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('PARA_REVISION');
  });

  it('no se aprueba si se acordó otra banderola mientras la preparación estaba en revisión', async () => {
    const { tx, servicio } = crearEntorno({ partes: [parteTela, parteBanderola(1)], banderolasAcordadas: 2, referencias: [1], estado: 'PARA_REVISION' });

    await expect(servicio.aprobar('prep_1', undefined, { usuarioId: 'usr_rec' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.preparacionProduccion.update).not.toHaveBeenCalled();
  });

  it('se aprueba cuando las banderolas están completas', async () => {
    const { tx, servicio } = crearEntorno({ partes: [parteTela, parteBanderola(1)], banderolasAcordadas: 1, referencias: [1], estado: 'PARA_REVISION' });

    await servicio.aprobar('prep_1', undefined, { usuarioId: 'usr_rec' });

    expect(tx.preparacionProduccion.update.mock.calls[0][0].data.estado).toBe('APROBADA');
  });
});
