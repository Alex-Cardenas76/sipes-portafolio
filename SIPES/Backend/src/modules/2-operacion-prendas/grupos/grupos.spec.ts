import { BadRequestException } from '@nestjs/common';
import { GruposService } from './grupos.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';

describe('GruposService: corte del grupo', () => {
  const prisma = {
    pedido: { findUnique: jest.fn() },
    tipoProducto: { findFirst: jest.fn() },
    valorAtributo: { findUnique: jest.fn() },
    grupo: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const actor = { usuarioId: 'usr_rec' };
  const service = new GruposService(prisma as any, new AuditoriaService(prisma as any));
  const dto = { nombre: 'Jugadores', tipoProductoId: 'prod1', corteValorId: 'corte1', cantidadContratada: 12 };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operar: (tx: typeof prisma) => unknown) => operar(prisma));
    prisma.$queryRaw.mockResolvedValue([{ id: 'ped1' }]);
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped1' });
    prisma.tipoProducto.findFirst.mockResolvedValue({ id: 'prod1' });
    prisma.valorAtributo.findUnique.mockResolvedValue({ activo: true, atributo: { codigo: 'CORTE' } });
    prisma.grupo.create.mockResolvedValue({ id: 'g1' });
    prisma.grupo.findUnique.mockResolvedValue({ pedidoId: 'ped1' });
    prisma.grupo.update.mockResolvedValue({ id: 'g1' });
  });

  it('guarda el corte del grupo al crearlo', async () => {
    await service.crear('ped1', dto, actor);
    expect(prisma.grupo.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ corteValorId: 'corte1' }),
    }));
  });

  it('rechaza un valor que no es del atributo CORTE', async () => {
    prisma.valorAtributo.findUnique.mockResolvedValue({ activo: true, atributo: { codigo: 'TELA' } });
    await expect(service.crear('ped1', dto, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.grupo.create).not.toHaveBeenCalled();
  });

  it('rechaza un corte inexistente o inactivo', async () => {
    prisma.valorAtributo.findUnique.mockResolvedValueOnce(null);
    await expect(service.crear('ped1', dto, actor)).rejects.toBeInstanceOf(BadRequestException);
    prisma.valorAtributo.findUnique.mockResolvedValueOnce({ activo: false, atributo: { codigo: 'CORTE' } });
    await expect(service.crear('ped1', dto, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('al editar valida el corte nuevo y no lo toca si no viene', async () => {
    await service.actualizar('g1', { corteValorId: 'corte2' }, actor);
    expect(prisma.valorAtributo.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'corte2' } }));
    expect(prisma.grupo.update).toHaveBeenCalledWith(expect.objectContaining({ data: { corteValorId: 'corte2' } }));

    prisma.valorAtributo.findUnique.mockClear();
    await service.actualizar('g1', { nombre: 'Otro' }, actor);
    expect(prisma.valorAtributo.findUnique).not.toHaveBeenCalled();
  });
});
