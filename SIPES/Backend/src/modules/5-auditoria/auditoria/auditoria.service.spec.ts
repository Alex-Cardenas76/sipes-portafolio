import { Test } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { OrigenCambio, Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AuditoriaService } from './auditoria.service';

async function crearServicio() {
  const registroCambio = { create: jest.fn(), findMany: jest.fn().mockResolvedValue([]) };
  const moduleRef = await Test.createTestingModule({
    providers: [AuditoriaService, { provide: PrismaService, useValue: { registroCambio } }],
  }).compile();
  return { service: moduleRef.get(AuditoriaService), registroCambio };
}

const base = { pedidoId: 'ped_1', entidad: 'Prenda', entidadId: 'pre_1' };

describe('registrar', () => {
  it('guarda un cambio de usuario con su autor y valores nulos como DbNull', async () => {
    const { service, registroCambio } = await crearServicio();

    await service.registrar({ ...base, campo: 'numero', valorNuevo: '10', origen: OrigenCambio.USUARIO, autorUsuarioId: 'usr_1' });

    expect(registroCambio.create.mock.calls[0][0].data).toMatchObject({
      pedidoId: 'ped_1',
      campo: 'numero',
      valorAnterior: Prisma.DbNull,
      valorNuevo: '10',
      autorUsuarioId: 'usr_1',
      autorEnlaceId: null,
    });
  });

  it('distingue al cliente que actúa por enlace de un usuario interno', async () => {
    const { service, registroCambio } = await crearServicio();

    await service.registrar({ ...base, origen: OrigenCambio.CLIENTE_ENLACE, autorEnlaceId: 'enl_1' });

    expect(registroCambio.create.mock.calls[0][0].data).toMatchObject({ autorUsuarioId: null, autorEnlaceId: 'enl_1' });
  });

  it('acepta un cambio del sistema sin actor', async () => {
    const { service, registroCambio } = await crearServicio();

    await service.registrar({ ...base, origen: OrigenCambio.SISTEMA });

    expect(registroCambio.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ origen: OrigenCambio.USUARIO }],
    [{ origen: OrigenCambio.USUARIO, autorUsuarioId: 'usr_1', autorEnlaceId: 'enl_1' }],
    [{ origen: OrigenCambio.CLIENTE_ENLACE, autorUsuarioId: 'usr_1' }],
    [{ origen: OrigenCambio.SISTEMA, autorUsuarioId: 'usr_1' }],
  ])('rechaza un origen incoherente con su actor: %j', async (actor) => {
    const { service, registroCambio } = await crearServicio();

    await expect(service.registrar({ ...base, ...actor })).rejects.toThrow(BadRequestException);
    expect(registroCambio.create).not.toHaveBeenCalled();
  });

  it('escribe dentro de la transacción recibida', async () => {
    const { service, registroCambio } = await crearServicio();
    const tx: any = { registroCambio: { create: jest.fn() } };

    await service.registrar({ ...base, origen: OrigenCambio.SISTEMA }, tx);

    expect(tx.registroCambio.create).toHaveBeenCalledTimes(1);
    expect(registroCambio.create).not.toHaveBeenCalled();
  });
});

describe('listar', () => {
  it('aplica los filtros recibidos y ordena del más reciente al más antiguo', async () => {
    const { service, registroCambio } = await crearServicio();

    await service.listar({ pedidoId: 'ped_1', entidad: 'Prenda', origen: OrigenCambio.CLIENTE_ENLACE, limit: 20 });

    const argumentos = registroCambio.findMany.mock.calls[0][0];
    expect(argumentos.where).toEqual({ pedidoId: 'ped_1', entidad: 'Prenda', origen: 'CLIENTE_ENLACE' });
    expect(argumentos.orderBy).toEqual({ creadoEn: 'desc' });
    expect(argumentos.take).toBe(20);
  });

  it('limita a 100 registros por defecto', async () => {
    const { service, registroCambio } = await crearServicio();

    await service.listar({});

    expect(registroCambio.findMany.mock.calls[0][0].take).toBe(100);
  });
});
