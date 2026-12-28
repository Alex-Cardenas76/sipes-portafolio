import { BadRequestException } from '@nestjs/common';
import { PrendasService } from './prendas.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

describe('PrendasService: carga masiva por lotes', () => {
  const grupo = { id: 'g1', pedidoId: 'p1', tipoProductoId: 'producto1', politicaNumeracion: 'LIBRE', tipoProducto: {} };
  const prisma: any = {
    grupo: { findUnique: jest.fn() },
    tipoProducto: { findMany: jest.fn() },
    tallaCatalogo: { findMany: jest.fn() },
    valorAtributo: { findMany: jest.fn() },
    diseno: { findFirst: jest.fn() },
    participante: { createManyAndReturn: jest.fn() },
    prenda: { createManyAndReturn: jest.fn() },
    registroCambio: { create: jest.fn(), createMany: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const actor = { usuarioId: 'usr_rec' };
  const service = new PrendasService(prisma, new AuditoriaService(prisma));

  const filas = (n: number) => Array.from({ length: n }, (_, i) => ({ nombre: `Persona ${i + 1}`, apodo: `P${i + 1}`, talla: 'M', numero: String(i + 1) }));

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operar: (tx: typeof prisma) => unknown) => operar(prisma));
    prisma.$queryRaw.mockResolvedValue([{ id: 'p1' }]);
    prisma.grupo.findUnique.mockResolvedValue(grupo);
    prisma.tallaCatalogo.findMany.mockResolvedValue([{ id: 'tM', codigo: 'M' }]);
    prisma.participante.createManyAndReturn.mockImplementation(async ({ data }: any) => data.map((d: any) => ({ ...d })));
    prisma.prenda.createManyAndReturn.mockImplementation(async ({ data }: any) => data.map((d: any) => ({ ...d })));
  });

  it('importa por nombre o código y usa el catálogo de talla de cada producto', async () => {
    prisma.grupo.findUnique.mockResolvedValue({ ...grupo, productosPermitidosIds: ['producto1', 'producto2'] });
    prisma.tipoProducto.findMany.mockResolvedValue([
      { id: 'producto1', codigo: 'CAMISETA', nombre: 'Camiseta sola' },
      { id: 'producto2', codigo: 'CONJUNTO', nombre: 'Camiseta + short' },
    ]);
    prisma.tallaCatalogo.findMany.mockResolvedValue([
      { id: 'camisetaM', codigo: 'M', tipoProductoId: 'producto1' },
      { id: 'conjuntoM', codigo: 'M', tipoProductoId: 'producto2' },
    ]);
    const [una, otra] = filas(2);
    await service.cargaMasiva('g1', [{ ...una, producto: 'camiseta sola' }, { ...otra, producto: 'CONJUNTO', tallaShort: 'M' }], actor);
    expect(prisma.prenda.createManyAndReturn.mock.calls[0][0].data).toMatchObject([
      { tipoProductoId: 'producto1', tallaId: 'camisetaM', tallaShortId: null },
      { tipoProductoId: 'producto2', tallaId: 'conjuntoM', tallaShortId: 'conjuntoM' },
    ]);
    prisma.prenda.createManyAndReturn.mockClear();
    await expect(service.cargaMasiva('g1', [{ ...una, producto: 'KIT' }], actor)).rejects.toThrow('Fila 1');
    expect(prisma.prenda.createManyAndReturn).not.toHaveBeenCalled();
  });

  it('carga 50 filas con tres escrituras de lote y no con una consulta por fila', async () => {
    const respuesta = await service.cargaMasiva('g1', filas(50), actor);

    expect(prisma.participante.createManyAndReturn).toHaveBeenCalledTimes(1);
    expect(prisma.prenda.createManyAndReturn).toHaveBeenCalledTimes(1);
    expect(prisma.registroCambio.createMany).toHaveBeenCalledTimes(2);
    expect(prisma.registroCambio.create).not.toHaveBeenCalled();
    expect(respuesta.creados).toHaveLength(50);
  });

  it('enlaza cada prenda con su participante y conserva el orden de las filas', async () => {
    const respuesta = await service.cargaMasiva('g1', filas(3), actor);

    const participantes = prisma.participante.createManyAndReturn.mock.calls[0][0].data;
    const prendas = prisma.prenda.createManyAndReturn.mock.calls[0][0].data;
    expect(participantes.map((p: any) => p.nombrePersona)).toEqual(['Persona 1', 'Persona 2', 'Persona 3']);
    expect(prendas.map((p: any) => p.participanteId)).toEqual(participantes.map((p: any) => p.id));
    expect(prendas.map((p: any) => p.numero)).toEqual(['1', '2', '3']);
    expect(respuesta.creados.map((c: any) => c.participanteId)).toEqual(participantes.map((p: any) => p.id));
    expect(respuesta.creados.map((c: any) => c.prendaId)).toEqual(prendas.map((p: any) => p.id));
    expect(new Set([...participantes, ...prendas].map((x: any) => x.id)).size).toBe(6);
  });

  it('deja un registro de cambio por participante y por prenda, a nombre del usuario', async () => {
    await service.cargaMasiva('g1', filas(2), actor);

    const registros = prisma.registroCambio.createMany.mock.calls.flatMap((llamada: any) => llamada[0].data);
    expect(registros).toHaveLength(4);
    expect(registros.filter((r: any) => r.entidad === 'Participante')).toHaveLength(2);
    expect(registros.filter((r: any) => r.entidad === 'Prenda')).toHaveLength(2);
    for (const r of registros) {
      expect(r).toMatchObject({ pedidoId: 'p1', origen: 'USUARIO', autorUsuarioId: 'usr_rec', autorEnlaceId: null, campo: null });
    }
  });

  it('pide un tiempo máximo mayor que el de una transacción normal para cargas grandes', async () => {
    await service.cargaMasiva('g1', filas(50), actor);
    const opciones = prisma.$transaction.mock.calls[0][1];
    expect(opciones.timeout).toBeGreaterThan(10_000);
  });

  it('una fila con talla inexistente se rechaza con su número antes de escribir nada', async () => {
    const lista = filas(20);
    (lista[12] as any).talla = 'XXG';

    await expect(service.cargaMasiva('g1', lista, actor)).rejects.toThrow('Fila 13: talla no válida para el producto.');
    await expect(service.cargaMasiva('g1', lista, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.participante.createManyAndReturn).not.toHaveBeenCalled();
    expect(prisma.registroCambio.createMany).not.toHaveBeenCalled();
  });

  it('una fila sin nombre se rechaza con su número', async () => {
    const lista = filas(5);
    (lista[2] as any).nombre = '   ';
    await expect(service.cargaMasiva('g1', lista, actor)).rejects.toThrow('Fila 3: falta el nombre.');
  });

  it('resuelve un corte diferente para cada fila cuando el grupo usa corte por prenda', async () => {
    prisma.grupo.findUnique.mockResolvedValue({ ...grupo, corteValorId: null });
    prisma.valorAtributo.findMany.mockResolvedValue([
      { id: 'recto', codigo: 'RECTO', etiqueta: 'Recto' },
      { id: 'entallado', codigo: 'ENTALLADO', etiqueta: 'Entallado' },
    ]);
    const [primera, segunda] = filas(2);
    await service.cargaMasiva('g1', [{ ...primera, corte: 'Recto' }, { ...segunda, corte: 'entallado' }], actor);
    expect(prisma.prenda.createManyAndReturn.mock.calls[0][0].data.map((prenda: { corteValorId: string }) => prenda.corteValorId))
      .toEqual(['recto', 'entallado']);
  });

  it('rechaza una fila sin corte antes de crear participantes en un grupo por prenda', async () => {
    prisma.grupo.findUnique.mockResolvedValue({ ...grupo, corteValorId: null });
    prisma.valorAtributo.findMany.mockResolvedValue([]);
    await expect(service.cargaMasiva('g1', filas(1), actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.participante.createManyAndReturn).not.toHaveBeenCalled();
  });
});
