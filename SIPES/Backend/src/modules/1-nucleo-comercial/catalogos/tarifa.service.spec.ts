import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TipoTarifa } from '@prisma/client';
import { TarifaService } from './tarifa.service';
import { PrismaService } from '../../../core/prisma/prisma.service';

function buildPrismaMock() {
  const prisma: any = {
    tarifa: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((callback: any) => callback(prisma));
  return prisma;
}

async function crearServicio(prisma: any): Promise<TarifaService> {
  const moduleRef = await Test.createTestingModule({
    providers: [TarifaService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return moduleRef.get(TarifaService);
}

const dto = { tipo: TipoTarifa.PRODUCTO, concepto: 'KIT_FUTBOL', valor: 150, vigenteDesde: '2026-11-01T00:00:00.000Z' };

describe('R-I06 · create', () => {
  it('crea la tarifa cuando no hay una vigente del mismo concepto', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findFirst.mockResolvedValue(null);
    prisma.tarifa.create.mockResolvedValue({ id: 'tar_1' });
    const service = await crearServicio(prisma);

    await service.create(dto);

    expect(prisma.tarifa.update).not.toHaveBeenCalled();
    expect(prisma.tarifa.create.mock.calls[0][0].data).toMatchObject({ concepto: 'KIT_FUTBOL', valor: 150 });
  });

  it('cierra la tarifa vigente en la fecha de inicio de la nueva', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findFirst.mockResolvedValue({ id: 'tar_0', vigenteDesde: new Date('2026-01-01T00:00:00.000Z') });
    prisma.tarifa.create.mockResolvedValue({ id: 'tar_1' });
    const service = await crearServicio(prisma);

    await service.create(dto);

    expect(prisma.tarifa.update).toHaveBeenCalledWith({
      where: { id: 'tar_0' },
      data: { vigenteHasta: new Date(dto.vigenteDesde) },
    });
    expect(prisma.tarifa.update.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.tarifa.create.mock.invocationCallOrder[0],
    );
  });

  it('rechaza una tarifa que no inicia después de la vigente', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findFirst.mockResolvedValue({ id: 'tar_0', vigenteDesde: new Date('2026-12-01T00:00:00.000Z') });
    const service = await crearServicio(prisma);

    await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    expect(prisma.tarifa.create).not.toHaveBeenCalled();
  });
});

describe('findVigentes', () => {
  it('filtra activas dentro del rango de fechas y por tipo', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findMany.mockResolvedValue([]);
    const service = await crearServicio(prisma);

    await service.findVigentes(TipoTarifa.TELA);

    const where = prisma.tarifa.findMany.mock.calls[0][0].where;
    expect(where.activo).toBe(true);
    expect(where.tipo).toBe(TipoTarifa.TELA);
    expect(where.vigenteDesde).toBeDefined();
    expect(where.OR).toHaveLength(2);
  });
});

describe('update', () => {
  it('lanza NotFoundException si la tarifa no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.update('x', { activo: false })).rejects.toThrow(NotFoundException);
  });

  it('rechaza una vigenteHasta anterior a vigenteDesde', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findUnique.mockResolvedValue({ id: 'tar_1', vigenteDesde: new Date('2026-06-01T00:00:00.000Z') });
    const service = await crearServicio(prisma);

    await expect(service.update('tar_1', { vigenteHasta: '2026-05-01T00:00:00.000Z' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('nunca modifica el valor de la tarifa', async () => {
    const prisma = buildPrismaMock();
    prisma.tarifa.findUnique.mockResolvedValue({ id: 'tar_1', vigenteDesde: new Date('2026-01-01T00:00:00.000Z') });
    prisma.tarifa.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.update('tar_1', { activo: false, nota: 'retirada' });

    const data = prisma.tarifa.update.mock.calls[0][0].data;
    expect(data).toEqual({ activo: false, nota: 'retirada' });
    expect(data.valor).toBeUndefined();
  });
});
