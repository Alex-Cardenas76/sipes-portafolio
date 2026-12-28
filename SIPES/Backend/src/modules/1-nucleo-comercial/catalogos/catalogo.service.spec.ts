import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CatalogoService } from './catalogo.service';
import { PrismaService } from '../../../core/prisma/prisma.service';

function buildPrismaMock() {
  return {
    tipoProducto: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    tallaCatalogo: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    atributo: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    valorAtributo: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    ubicacionPersonalizacion: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    ubicacionTipoProducto: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn() },
    personalizacion: { count: jest.fn() },
  };
}

async function crearServicio(prisma: any): Promise<CatalogoService> {
  const moduleRef = await Test.createTestingModule({
    providers: [CatalogoService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return moduleRef.get(CatalogoService);
}

describe('listados', () => {
  it('solo devuelve registros activos por defecto', async () => {
    const prisma = buildPrismaMock();
    prisma.tipoProducto.findMany.mockResolvedValue([]);
    prisma.atributo.findMany.mockResolvedValue([]);
    const service = await crearServicio(prisma);

    await service.listTiposProducto();
    await service.listAtributos();

    expect(prisma.tipoProducto.findMany.mock.calls[0][0].where).toEqual({ activo: true });
    expect(prisma.atributo.findMany.mock.calls[0][0].where).toEqual({ activo: true });
    expect(prisma.atributo.findMany.mock.calls[0][0].include.valores.where).toEqual({ activo: true });
  });

  it('incluye inactivos cuando se solicita', async () => {
    const prisma = buildPrismaMock();
    prisma.tallaCatalogo.findMany.mockResolvedValue([]);
    const service = await crearServicio(prisma);

    await service.listTallas('tp_1', true);

    expect(prisma.tallaCatalogo.findMany.mock.calls[0][0].where).toEqual({ tipoProductoId: 'tp_1' });
  });
});

describe('tipo de producto', () => {
  it('rechaza crear un producto sin ningún componente', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(service.createTipoProducto({ codigo: 'VACIO', nombre: 'Vacío' })).rejects.toThrow(BadRequestException);
    expect(prisma.tipoProducto.create).not.toHaveBeenCalled();
  });

  it('admite las mangas sin componentes porque no llevan camiseta, short, medias ni falda', async () => {
    const prisma = buildPrismaMock();
    prisma.tipoProducto.create.mockResolvedValue({ id: 'tp_manga' });
    const service = await crearServicio(prisma);

    await service.createTipoProducto({ codigo: 'MANGA_SOL', nombre: 'Manga para el sol (par)' });

    expect(prisma.tipoProducto.create.mock.calls[0][0].data).toMatchObject({ codigo: 'MANGA_SOL', cantidadCamisetas: 0 });
  });

  it('crea un producto con al menos un componente', async () => {
    const prisma = buildPrismaMock();
    prisma.tipoProducto.create.mockResolvedValue({ id: 'tp_1' });
    const service = await crearServicio(prisma);

    await service.createTipoProducto({ codigo: 'KIT', nombre: 'Kit', cantidadCamisetas: 1, cantidadShorts: 1 });

    expect(prisma.tipoProducto.create.mock.calls[0][0].data).toMatchObject({
      codigo: 'KIT',
      cantidadCamisetas: 1,
      cantidadShorts: 1,
      cantidadParesMedias: 0,
      cantidadFaldas: 0,
    });
  });

  it('rechaza una actualización que deja al producto sin componentes', async () => {
    const prisma = buildPrismaMock();
    prisma.tipoProducto.findUnique.mockResolvedValue({
      id: 'tp_1',
      codigo: 'KIT',
      cantidadCamisetas: 1,
      cantidadShorts: 0,
      cantidadParesMedias: 0,
      cantidadFaldas: 0,
    });
    const service = await crearServicio(prisma);

    await expect(service.updateTipoProducto('tp_1', { cantidadCamisetas: 0 })).rejects.toThrow(BadRequestException);
    expect(prisma.tipoProducto.update).not.toHaveBeenCalled();
  });

  it('lanza NotFoundException si el producto no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.tipoProducto.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.updateTipoProducto('x', { nombre: 'Nuevo' })).rejects.toThrow(NotFoundException);
  });
});

describe('tallas', () => {
  it('no crea una talla para un producto inexistente', async () => {
    const prisma = buildPrismaMock();
    prisma.tipoProducto.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(
      service.createTalla({ tipoProductoId: 'x', codigo: 'M', etiqueta: 'Mediana' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.tallaCatalogo.create).not.toHaveBeenCalled();
  });

  it('desactiva una talla existente', async () => {
    const prisma = buildPrismaMock();
    prisma.tallaCatalogo.findUnique.mockResolvedValue({ id: 'tl_1' });
    prisma.tallaCatalogo.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.updateTalla('tl_1', { activo: false });

    expect(prisma.tallaCatalogo.update.mock.calls[0][0].data).toEqual({ activo: false });
  });
});

describe('atributos y valores', () => {
  it('no crea un valor para un atributo inexistente', async () => {
    const prisma = buildPrismaMock();
    prisma.atributo.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.createValorAtributo('x', { codigo: 'A', etiqueta: 'A' })).rejects.toThrow(NotFoundException);
  });

  it('crea el valor dentro del atributo indicado', async () => {
    const prisma = buildPrismaMock();
    prisma.atributo.findUnique.mockResolvedValue({ id: 'at_1' });
    prisma.valorAtributo.create.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.createValorAtributo('at_1', { codigo: 'DRY_FIT', etiqueta: 'Dry Fit' });

    expect(prisma.valorAtributo.create.mock.calls[0][0].data).toMatchObject({ atributoId: 'at_1', codigo: 'DRY_FIT' });
  });
});

describe('R-G10 · compatibilidad ubicación y producto', () => {
  it('habilita la compatibilidad de forma idempotente', async () => {
    const prisma = buildPrismaMock();
    prisma.ubicacionPersonalizacion.findUnique.mockResolvedValue({ id: 'ub_1' });
    prisma.tipoProducto.findUnique.mockResolvedValue({ id: 'tp_1' });
    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue(null);
    prisma.ubicacionTipoProducto.create.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.habilitarUbicacionParaProducto('ub_1', 'tp_1');

    expect(prisma.ubicacionTipoProducto.create.mock.calls[0][0].data).toEqual({
      ubicacionId: 'ub_1',
      tipoProductoId: 'tp_1',
    });
  });

  it('no duplica una compatibilidad existente', async () => {
    const prisma = buildPrismaMock();
    prisma.ubicacionPersonalizacion.findUnique.mockResolvedValue({ id: 'ub_1' });
    prisma.tipoProducto.findUnique.mockResolvedValue({ id: 'tp_1' });
    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue({ ubicacionId: 'ub_1', tipoProductoId: 'tp_1' });
    const service = await crearServicio(prisma);

    await service.habilitarUbicacionParaProducto('ub_1', 'tp_1');

    expect(prisma.ubicacionTipoProducto.create).not.toHaveBeenCalled();
  });

  it('rechaza retirar la compatibilidad si hay personalizaciones que la usan', async () => {
    const prisma = buildPrismaMock();
    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue({});
    prisma.personalizacion.count.mockResolvedValue(2);
    const service = await crearServicio(prisma);

    await expect(service.retirarUbicacionDeProducto('ub_1', 'tp_1')).rejects.toThrow(ConflictException);
    expect(prisma.ubicacionTipoProducto.delete).not.toHaveBeenCalled();
  });

  it('retira la compatibilidad cuando nadie la usa', async () => {
    const prisma = buildPrismaMock();
    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue({});
    prisma.personalizacion.count.mockResolvedValue(0);
    prisma.ubicacionTipoProducto.delete.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.retirarUbicacionDeProducto('ub_1', 'tp_1');

    expect(prisma.personalizacion.count).toHaveBeenCalledWith({
      where: { ubicacionId: 'ub_1', prenda: { tipoProductoId: 'tp_1' } },
    });
    expect(prisma.ubicacionTipoProducto.delete).toHaveBeenCalledTimes(1);
  });

  it('lanza NotFoundException al retirar una compatibilidad que no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.retirarUbicacionDeProducto('ub_1', 'tp_1')).rejects.toThrow(NotFoundException);
  });
});
