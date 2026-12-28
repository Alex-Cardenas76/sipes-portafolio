import { ConflictException } from '@nestjs/common';
import { DisenoService } from './diseno.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

describe('DisenoService', () => {
  const prisma = {
    disenoVersion: { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn(), create: jest.fn() },
    diseno: { delete: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    colorPedido: { findUnique: jest.fn(), deleteMany: jest.fn() },
    bloquePedido: { findUnique: jest.fn() },
    prenda: { count: jest.fn() },
    preparacionProduccionDetalle: { count: jest.fn() },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const service = new DisenoService(prisma as any, {} as any, new AuditoriaService(prisma as any));

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([{ id: 'p1' }]);
    prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) => fn(prisma));
    prisma.disenoVersion.findUnique.mockResolvedValue({ id: 'v1', numero: 1, disenoId: 'd1', estado: 'PROPUESTO', diseno: { pedidoId: 'p1' } });
    prisma.disenoVersion.updateMany.mockResolvedValue({ count: 1 });
    prisma.diseno.findUnique.mockResolvedValue({ id: 'd1', versionAprobadaId: 'v1' });
  });

  it.each(['BORRADOR', 'PROPUESTO'])('impide otra versión si la última está en %s', async (estado) => {
    prisma.diseno.findUnique.mockResolvedValue({ id: 'd1', pedidoId: 'p1', activo: true });
    prisma.disenoVersion.findFirst.mockResolvedValue({ numero: 2, estado, colores: [] });
    const mockups = { subir: jest.fn().mockResolvedValue({ referencia: 'mockup-nuevo' }), eliminar: jest.fn().mockResolvedValue(undefined) };
    const conArchivos = new DisenoService(prisma as any, mockups as any, new AuditoriaService(prisma as any));

    await expect(conArchivos.crearVersion('d1', {} as Express.Multer.File, 'recepcion1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.disenoVersion.create).not.toHaveBeenCalled();
    expect(mockups.eliminar).toHaveBeenCalledWith('mockup-nuevo');
  });

  it('protege un color vinculado a una versión y explica dónde se usa', async () => {
    prisma.colorPedido.findUnique.mockResolvedValue({ pedidoId: 'p1' });
    prisma.disenoVersion.findMany.mockResolvedValue([{ numero: 2, diseno: { nombre: 'Frente' } }]);

    await expect(service.eliminarColorPedido('c1', 'recepcion1')).rejects.toThrow('Frente (V2)');
    expect(prisma.colorPedido.deleteMany).not.toHaveBeenCalled();
  });

  it('elimina de la paleta un color sin asociaciones', async () => {
    prisma.colorPedido.findUnique.mockResolvedValue({ pedidoId: 'p1' });
    prisma.disenoVersion.findMany.mockResolvedValue([]);
    prisma.colorPedido.deleteMany.mockResolvedValue({ count: 1 });

    await expect(service.eliminarColorPedido('c1', 'recepcion1')).resolves.toEqual({ id: 'c1', eliminado: true });
  });

  it('bloquea el borrado de un diseño si Diseño está cerrado', async () => {
    prisma.diseno.findUnique.mockResolvedValue({ pedidoId: 'p1' });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'CERRADO' });

    await expect(service.eliminar('d1', 'recepcion1')).rejects.toThrow('Abre el bloque de Diseño');
    expect(prisma.diseno.delete).not.toHaveBeenCalled();
  });

  it('pide reasignar las prendas antes de borrar el diseño', async () => {
    prisma.diseno.findUnique.mockResolvedValue({ pedidoId: 'p1' });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });
    prisma.prenda.count.mockResolvedValue(1);

    await expect(service.eliminar('d1', 'recepcion1')).rejects.toThrow('Reasigna las prendas');
    expect(prisma.diseno.delete).not.toHaveBeenCalled();
  });

  it('conserva el diseño incluido en un cierre histórico', async () => {
    prisma.diseno.findUnique.mockResolvedValue({ pedidoId: 'p1' });
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'ABIERTO' });
    prisma.prenda.count.mockResolvedValue(0);
    prisma.preparacionProduccionDetalle.count.mockResolvedValue(0);
    prisma.disenoVersion.findMany.mockResolvedValue([{ estado: 'APROBADO', congeladaEn: new Date() }]);

    await expect(service.eliminar('d1', 'recepcion1')).rejects.toThrow('cierre histórico');
    expect(prisma.diseno.delete).not.toHaveBeenCalled();
  });

  it('aprueba la versión visual por WhatsApp sin exigir colores ni cerrar el bloque', async () => {
    await service.aprobar('v1', 'recepcion1');
    expect(prisma.disenoVersion.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ estado: 'APROBADO', aprobadoPorId: 'recepcion1', canalAprobacion: 'WHATSAPP' }),
    }));
    expect(prisma.diseno.update).toHaveBeenCalledWith({ where: { id: 'd1' }, data: { versionAprobadaId: 'v1' } });
  });

  it('no aprueba una versión que no esté propuesta', async () => {
    prisma.disenoVersion.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.aprobar('v1', 'recepcion1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.diseno.update).not.toHaveBeenCalled();
  });

  it('registra la aprobación visual con el usuario que la comunicó', async () => {
    await service.aprobar('v1', 'recepcion1');

    const registros = prisma.registroCambio.create.mock.calls.map((llamada: any) => llamada[0].data);
    expect(registros[0]).toMatchObject({
      pedidoId: 'p1',
      entidad: 'DisenoVersion',
      entidadId: 'v1',
      campo: 'estado',
      valorAnterior: 'PROPUESTO',
      valorNuevo: 'APROBADO',
      origen: 'USUARIO',
      autorUsuarioId: 'recepcion1',
    });
  });

  it('no registra una aprobación que la base rechaza por estado', async () => {
    prisma.disenoVersion.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.aprobar('v1', 'recepcion1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.registroCambio.create).not.toHaveBeenCalled();
  });
});
