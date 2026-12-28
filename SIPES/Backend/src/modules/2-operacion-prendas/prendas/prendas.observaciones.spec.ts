import { PrendasService } from './prendas.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { ContenidoSnapshotsService } from '../contenido-snapshots/contenido-snapshots.service';

describe('PrendasService: observaciones de la prenda', () => {
  const grupo = { id: 'g1', pedidoId: 'p1', tipoProductoId: 'producto1', politicaNumeracion: 'LIBRE', tipoProducto: {} };
  const prisma: any = {
    grupo: { findUnique: jest.fn() },
    participante: { findFirst: jest.fn(), create: jest.fn(), createManyAndReturn: jest.fn() },
    tallaCatalogo: { findMany: jest.fn() },
    diseno: { findFirst: jest.fn() },
    prenda: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn(), createManyAndReturn: jest.fn() },
    registroCambio: { create: jest.fn(), createMany: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const actor = { usuarioId: 'usr_rec' };
  const service = new PrendasService(prisma, new AuditoriaService(prisma));

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operar: (tx: typeof prisma) => unknown) => operar(prisma));
    prisma.$queryRaw.mockResolvedValue([{ id: 'p1' }]);
    prisma.grupo.findUnique.mockResolvedValue(grupo);
    prisma.participante.findFirst.mockResolvedValue({ id: 'pa1' });
    prisma.participante.create.mockResolvedValue({ id: 'pa_nuevo' });
    prisma.tallaCatalogo.findMany.mockResolvedValue([{ id: 'tM', codigo: 'M' }]);
    prisma.prenda.create.mockResolvedValue({ id: 'pr1' });
    prisma.participante.createManyAndReturn.mockImplementation(async ({ data }: any) => data.map((d: any) => ({ ...d })));
    prisma.prenda.createManyAndReturn.mockImplementation(async ({ data }: any) => data.map((d: any) => ({ ...d })));
  });

  it('guarda la observación al crear una prenda y la deja nula si no se envía', async () => {
    await service.crear({ grupoId: 'g1', participanteId: 'pa1', observaciones: ' Ancho 76 cm, largo 83 cm ' }, actor);
    expect(prisma.prenda.create.mock.calls[0][0].data.observaciones).toBe('Ancho 76 cm, largo 83 cm');

    await service.crear({ grupoId: 'g1', participanteId: 'pa1' }, actor);
    expect(prisma.prenda.create.mock.calls[1][0].data.observaciones).toBeNull();
  });

  it('la carga masiva conserva la observación de cada fila', async () => {
    await service.cargaMasiva('g1', [{ nombre: 'VICTOR', talla: 'M', observaciones: 'Short talla L' }], actor);

    expect(prisma.prenda.createManyAndReturn.mock.calls[0][0].data[0].observaciones).toBe('Short talla L');
  });

  it('actualizar solo toca la observación cuando se envía', async () => {
    prisma.prenda.findUnique.mockResolvedValue({
      id: 'pr1',
      disenoId: null,
      esArquero: false,
      tipoProductoId: 'producto1',
      grupo: { pedidoId: 'p1' },
    });
    prisma.prenda.update.mockResolvedValue({ id: 'pr1' });

    await service.actualizar('pr1', { numero: '10' }, actor);
    expect(prisma.prenda.update.mock.calls[0][0].data).not.toHaveProperty('observaciones');

    await service.actualizar('pr1', { observaciones: 'Falda short' }, actor);
    expect(prisma.prenda.update.mock.calls[1][0].data).toEqual({ observaciones: 'Falda short' });
  });
});

describe('ContenidoSnapshotsService: observaciones en el cierre de Lista', () => {
  it('incluye la observación de cada prenda', async () => {
    const tx: any = {
      pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'p1', codigo: 'SUB-000001' }) },
      regaloAcordado: { findMany: jest.fn().mockResolvedValue([]) },
      grupo: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'g1',
            nombre: 'Grupo',
            tipoProducto: { id: 't1', codigo: 'CONJ', nombre: 'Conjunto' },
            cantidadContratada: 1,
            _count: { prendas: 1 },
            justificacionDiferenciaCantidad: null,
            politicaNumeracion: 'LIBRE',
            participantes: [
              {
                id: 'pa1',
                nombrePersona: 'VICTOR',
                prendas: [
                  {
                    id: 'pr1',
                    tipoProducto: { id: 't1', codigo: 'CONJ', nombre: 'Conjunto' },
                    nombreEnPrenda: 'VICTOR',
                    numero: '4',
                    genero: 'HOMBRE',
                    tipoPrenda: 'VENTA',
                    esArquero: false,
                    observaciones: 'Talla modificada',
                    talla: null,
                    tallaShort: null,
                    diseno: null,
                    excepciones: [],
                    personalizaciones: [],
                  },
                ],
              },
            ],
          },
        ]),
      },
    };

    const contenido = await new ContenidoSnapshotsService().lista(tx, 'p1');

    expect(contenido.datos.grupos[0].participantes[0].prendas[0].observaciones).toBe('Talla modificada');
  });
});
