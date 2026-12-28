import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { EntregaRegaloService } from './entrega-regalo.service';

describe('EntregaRegaloService', () => {
  const prisma = {
    pedido: { findUnique: jest.fn() },
    prenda: { findMany: jest.fn() },
    regaloAcordado: { findMany: jest.fn() },
    entregaRegalo: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const actor = { usuarioId: 'usr_des' };
  const service = new EntregaRegaloService(prisma as any, new AuditoriaService(prisma as any));
  const camiseta = { codigo: 'CAMISETA', cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };
  const prendas = (cantidad: number, tipoPrenda: string) => Array.from({ length: cantidad }, () => ({ tipoPrenda, tipoProducto: camiseta }));
  const acordados = [
    { tipo: 'CAMISETA', cantidad: 1, observaciones: 'Acordado por WhatsApp' },
    { tipo: 'CINTA_CAPITAN', cantidad: 2, observaciones: null },
    { tipo: 'BANDEROLA', cantidad: 1, observaciones: null },
  ];
  const entrega = { camisetasEntregadas: 1, cintasEntregadas: 2, banderolasEntregadas: 1 };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((operar: (tx: typeof prisma) => unknown) => operar(prisma));
    prisma.$queryRaw.mockResolvedValue([{ id: 'ped1' }]);
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped1' });
    prisma.prenda.findMany.mockResolvedValue([...prendas(24, 'VENTA'), ...prendas(1, 'OBSEQUIO')]);
    prisma.regaloAcordado.findMany.mockResolvedValue(acordados);
    prisma.entregaRegalo.findUnique.mockResolvedValue(null);
    prisma.entregaRegalo.create.mockResolvedValue({ id: 'reg1' });
  });

  it('informa solo los tipos y las cantidades acordados, sin las observaciones del acuerdo', async () => {
    const resultado = await service.obtener('ped1');

    expect(resultado.acordados).toEqual([
      { tipo: 'CAMISETA', cantidad: 1 },
      { tipo: 'CINTA_CAPITAN', cantidad: 2 },
      { tipo: 'BANDEROLA', cantidad: 1 },
    ]);
    expect(resultado.camisetasRegistradas).toBe(1);
    expect(resultado.entregado).toBeNull();
  });

  it('un pedido sin regalos acordados no tiene nada que entregar', async () => {
    prisma.regaloAcordado.findMany.mockResolvedValue([]);

    expect((await service.obtener('ped1')).acordados).toEqual([]);
  });

  it('un pedido inexistente responde 404', async () => {
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(service.obtener('ped1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('registra lo entregado por cantidades, con quien lo entregó', async () => {
    await service.registrar('ped1', entrega, actor);

    expect(prisma.entregaRegalo.create).toHaveBeenCalledWith({
      data: { pedidoId: 'ped1', camisetasEntregadas: 1, cintasEntregadas: 2, banderolasEntregadas: 1, observaciones: null, registradoPorId: 'usr_des' },
    });
  });

  it('corrige un registro existente en lugar de crear otro', async () => {
    prisma.entregaRegalo.findUnique.mockResolvedValue({ id: 'reg1' });
    prisma.entregaRegalo.update.mockResolvedValue({ id: 'reg1' });

    await service.registrar('ped1', { camisetasEntregadas: 0, cintasEntregadas: 1, banderolasEntregadas: 0 }, actor);

    expect(prisma.entregaRegalo.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'reg1' } }));
    expect(prisma.entregaRegalo.create).not.toHaveBeenCalled();
  });

  it('si no salió nada exige el motivo, y con motivo lo registra', async () => {
    const nada = { camisetasEntregadas: 0, cintasEntregadas: 0, banderolasEntregadas: 0 };

    await expect(service.registrar('ped1', nada, actor)).rejects.toBeInstanceOf(BadRequestException);
    await service.registrar('ped1', { ...nada, observaciones: 'El cliente no recogió el regalo' }, actor);

    expect(prisma.entregaRegalo.create).toHaveBeenCalledWith({ data: expect.objectContaining({ observaciones: 'El cliente no recogió el regalo' }) });
  });

  it('rechaza un pedido sin regalos acordados', async () => {
    prisma.regaloAcordado.findMany.mockResolvedValue([]);

    await expect(service.registrar('ped1', entrega, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('no permite entregar más cintas ni banderolas que las acordadas', async () => {
    await expect(service.registrar('ped1', { ...entrega, cintasEntregadas: 3 }, actor)).rejects.toThrow('No se pueden entregar 3 cintas de capitán: se acordaron 2.');
    await expect(service.registrar('ped1', { ...entrega, banderolasEntregadas: 2 }, actor)).rejects.toThrow('No se pueden entregar 2 banderolas: se acordaron 1.');
    expect(prisma.entregaRegalo.create).not.toHaveBeenCalled();
  });

  it('no permite entregar más camisetas que las acordadas', async () => {
    await expect(service.registrar('ped1', { ...entrega, camisetasEntregadas: 2 }, actor)).rejects.toThrow('No se pueden entregar 2 camisetas de regalo: se acordaron 1.');
  });

  it('no permite entregar más camisetas que las registradas en la Lista, aunque estén acordadas', async () => {
    prisma.prenda.findMany.mockResolvedValue(prendas(24, 'VENTA'));

    await expect(service.registrar('ped1', entrega, actor)).rejects.toThrow(/la Lista registra 0/);
    expect(prisma.entregaRegalo.create).not.toHaveBeenCalled();
  });
});
