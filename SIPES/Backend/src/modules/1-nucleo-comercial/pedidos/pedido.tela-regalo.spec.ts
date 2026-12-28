import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { EstadoPedido, RolUsuario } from '@prisma/client';
import { PedidoService } from './pedido.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';

const recepcionista = { id: 'usr_rec', rol: RolUsuario.RECEPCIONISTA };

const pedidoBase = {
  id: 'ped_1',
  estado: EstadoPedido.BORRADOR,
  clienteId: 'cli_1',
  fechaPedido: new Date('2026-11-01'),
  disenadorId: null,
  coDisenadorId: null,
};

function crearPrisma(pedido: object = pedidoBase) {
  const prisma: any = {
    pedido: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(pedido),
      create: jest.fn(async ({ data }: any) => ({ id: 'ped_1', ...data })),
      update: jest.fn().mockResolvedValue(pedido),
    },
    cliente: { findUnique: jest.fn().mockResolvedValue({ id: 'cli_1', activo: true }) },
    usuario: { findUnique: jest.fn().mockResolvedValue({ rol: RolUsuario.RECEPCIONISTA, activo: true }) },
    valorAtributo: { findUnique: jest.fn().mockResolvedValue({ activo: true, atributo: { codigo: 'TELA' } }) },
    bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTO' }) },
    registroCambio: { create: jest.fn() },
    notificacion: { createMany: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  prisma.$transaction = jest.fn((operar: any) => operar(prisma));
  return prisma;
}

async function crearServicio(prisma: any): Promise<PedidoService> {
  const modulo = await Test.createTestingModule({
    providers: [PedidoService, AuditoriaService, NotificacionesService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return modulo.get(PedidoService);
}

const datosActualizados = (prisma: any) => prisma.pedido.update.mock.calls[0][0].data;

describe('PedidoService: tela del pedido', () => {
  it('guarda la tela al crear el pedido', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await servicio.create({ clienteId: 'cli_1', telaValorId: 'tel_puma' }, recepcionista);

    expect(prisma.pedido.create.mock.calls[0][0].data).toMatchObject({ telaValorId: 'tel_puma' });
  });

  it('rechaza un valor que no es del atributo TELA', async () => {
    const prisma = crearPrisma();
    prisma.valorAtributo.findUnique.mockResolvedValue({ activo: true, atributo: { codigo: 'CUELLO' } });
    const servicio = await crearServicio(prisma);

    await expect(servicio.create({ clienteId: 'cli_1', telaValorId: 'val_cuello' }, recepcionista)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.pedido.create).not.toHaveBeenCalled();
  });

  it('rechaza una tela inexistente o inactiva', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);
    prisma.valorAtributo.findUnique.mockResolvedValueOnce(null);
    await expect(servicio.update('ped_1', { telaValorId: 'no_existe' }, recepcionista)).rejects.toBeInstanceOf(BadRequestException);
    prisma.valorAtributo.findUnique.mockResolvedValueOnce({ activo: false, atributo: { codigo: 'TELA' } });
    await expect(servicio.update('ped_1', { telaValorId: 'tel_vieja' }, recepcionista)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.pedido.update).not.toHaveBeenCalled();
  });

  it('cambia y retira la tela mientras la Lista está abierta', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await servicio.update('ped_1', { telaValorId: 'tel_dry' }, recepcionista);
    expect(datosActualizados(prisma)).toMatchObject({ telaValorId: 'tel_dry' });

    prisma.pedido.update.mockClear();
    await servicio.update('ped_1', { telaValorId: null }, recepcionista);
    expect(datosActualizados(prisma)).toMatchObject({ telaValorId: null });
  });

  it('no cambia la tela con la Lista cerrada', async () => {
    const prisma = crearPrisma();
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'CERRADO' });
    const servicio = await crearServicio(prisma);

    await expect(servicio.update('ped_1', { telaValorId: 'tel_dry' }, recepcionista)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.pedido.update).not.toHaveBeenCalled();
  });

  it('con la Lista cerrada se siguen editando los demás datos', async () => {
    const prisma = crearPrisma();
    prisma.bloquePedido.findUnique.mockResolvedValue({ estado: 'CERRADO' });
    const servicio = await crearServicio(prisma);

    await servicio.update('ped_1', { observaciones: 'nota' }, recepcionista);

    expect(prisma.pedido.update).toHaveBeenCalled();
    expect(prisma.bloquePedido.findUnique).not.toHaveBeenCalled();
  });
});

