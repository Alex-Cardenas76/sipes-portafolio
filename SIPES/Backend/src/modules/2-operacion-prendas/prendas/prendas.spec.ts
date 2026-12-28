import { BadRequestException } from '@nestjs/common';
import { PrendasService } from './prendas.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

describe('PrendasService', () => {
  const grupo = { id: 'g1', pedidoId: 'p1', tipoProductoId: 'producto1', politicaNumeracion: 'UNICA', tipoProducto: {} };
  const prisma = {
    grupo: { findUnique: jest.fn() },
    participante: { findFirst: jest.fn() },
    diseno: { findFirst: jest.fn() },
    prenda: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    tipoProducto: { findFirst: jest.fn() },
    ubicacionTipoProducto: { count: jest.fn() },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const actor = { usuarioId: 'usr_rec' };
  const service = new PrendasService(prisma as any, new AuditoriaService(prisma as any));

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operar: (tx: typeof prisma) => unknown) => operar(prisma));
    prisma.$queryRaw.mockResolvedValue([{ id: 'p1' }]);
    prisma.grupo.findUnique.mockResolvedValue(grupo);
    prisma.participante.findFirst.mockResolvedValue({ id: 'pa1' });
    prisma.prenda.create.mockResolvedValue({ id: 'pr1' });
  });

  it('hereda producto y política del grupo, sin aceptar una selección por prenda', async () => {
    await service.crear({ grupoId: 'g1', participanteId: 'pa1', numero: '7' }, actor);
    expect(prisma.prenda.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ tipoProductoId: 'producto1', politicaNumeracion: 'UNICA' }),
    }));
  });

  it('usa el mismo producto del grupo para arquero y exige un diseño compatible con ARQUERO', async () => {
    prisma.diseno.findFirst.mockResolvedValue({ id: 'diseno-arquero' });

    await service.crear({
      grupoId: 'g1',
      participanteId: 'pa1',
      disenoId: 'diseno-arquero',
      esArquero: true,
    }, actor);

    expect(prisma.diseno.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'diseno-arquero',
        pedidoId: 'p1',
        activo: true,
        tipoJugador: 'ARQUERO',
        productosPermitidos: { some: { tipoProductoId: 'producto1' } },
      },
      select: { id: true },
    });
    expect(prisma.prenda.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        tipoProductoId: 'producto1',
        esArquero: true,
        disenoId: 'diseno-arquero',
      }),
    }));
  });

  it('rechaza un participante de otro grupo', async () => {
    prisma.participante.findFirst.mockResolvedValue(null);
    await expect(service.crear({ grupoId: 'g1', participanteId: 'otro' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.prenda.create).not.toHaveBeenCalled();
  });

  it('rechaza un diseño incompatible antes de escribir', async () => {
    prisma.diseno.findFirst.mockResolvedValue(null);
    await expect(service.crear({ grupoId: 'g1', participanteId: 'pa1', disenoId: 'd2' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.prenda.create).not.toHaveBeenCalled();
  });

  it('registra la creación de la prenda con el usuario autenticado en la misma transacción', async () => {
    prisma.prenda.create.mockResolvedValue({ id: 'pr1', numero: '7', tallaId: null });

    await service.crear({ grupoId: 'g1', participanteId: 'pa1', numero: '7' }, actor);

    expect(prisma.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      pedidoId: 'p1',
      entidad: 'Prenda',
      entidadId: 'pr1',
      origen: 'USUARIO',
      autorUsuarioId: 'usr_rec',
      autorEnlaceId: null,
    });
  });

  it('no registra nada cuando la creación se rechaza antes de escribir', async () => {
    prisma.participante.findFirst.mockResolvedValue(null);

    await expect(service.crear({ grupoId: 'g1', participanteId: 'otro' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.registroCambio.create).not.toHaveBeenCalled();
  });
  describe('cambio de producto en la ficha interna', () => {
    const actual = {
      id: 'pr1',
      tipoProductoId: 'producto1',
      grupo: { ...grupo, productosPermitidosIds: ['producto1', 'producto2'] },
      esArquero: false,
      disenoId: 'diseno-anterior',
      excepciones: [],
      personalizaciones: [],
    };

    beforeEach(() => {
      prisma.prenda.findUnique.mockResolvedValue(actual);
      prisma.prenda.update.mockResolvedValue({ ...actual, tipoProductoId: 'producto2' });
      prisma.tipoProducto.findFirst.mockResolvedValue({ cantidadShorts: 0 });
    });

    it('cambia la prenda existente y limpia los datos que no se enviaron para el producto nuevo', async () => {
      await service.actualizar('pr1', { tipoProductoId: 'producto2', tallaId: 'talla-nueva' }, actor);
      expect(prisma.prenda.update).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'pr1' },
        data: { tipoProductoId: 'producto2', tallaId: 'talla-nueva', tallaShortId: null, disenoId: null },
      }));
    });

    it('rechaza cambios en grupos de producto fijo', async () => {
      prisma.prenda.findUnique.mockResolvedValue({ ...actual, grupo });
      await expect(service.actualizar('pr1', { tipoProductoId: 'producto2' }, actor)).rejects.toThrow('producto fijo');
      expect(prisma.prenda.update).not.toHaveBeenCalled();
    });

    it('rechaza un producto que no pertenece al grupo', async () => {
      await expect(service.actualizar('pr1', { tipoProductoId: 'producto3' }, actor)).rejects.toThrow('productos permitidos');
      expect(prisma.prenda.update).not.toHaveBeenCalled();
    });

    it('rechaza talla de short cuando el nuevo producto no incluye short', async () => {
      await expect(service.actualizar('pr1', { tipoProductoId: 'producto2', tallaShortId: 'short' }, actor)).rejects.toThrow('no incluye short');
      expect(prisma.prenda.update).not.toHaveBeenCalled();
    });

    it('protege las personalizaciones incompatibles', async () => {
      prisma.prenda.findUnique.mockResolvedValue({ ...actual, personalizaciones: [{ ubicacionId: 'short' }] });
      prisma.ubicacionTipoProducto.count.mockResolvedValue(0);
      await expect(service.actualizar('pr1', { tipoProductoId: 'producto2' }, actor)).rejects.toThrow('Quita las personalizaciones');
      expect(prisma.prenda.update).not.toHaveBeenCalled();
    });

    it('valida el diseño contra el producto nuevo', async () => {
      prisma.diseno.findFirst.mockResolvedValue(null);
      await expect(service.actualizar('pr1', { tipoProductoId: 'producto2', disenoId: 'otro-diseno' }, actor)).rejects.toThrow('no es compatible');
      expect(prisma.diseno.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ productosPermitidos: { some: { tipoProductoId: 'producto2' } } }),
      }));
      expect(prisma.prenda.update).not.toHaveBeenCalled();
    });
  });
});
