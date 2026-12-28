import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { EstadoPedido, RolUsuario } from '@prisma/client';
import { PedidoService } from './pedido.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';

const USUARIOS: Record<string, { rol: RolUsuario; activo: boolean }> = {
  usr_rec: { rol: RolUsuario.RECEPCIONISTA, activo: true },
  usr_dis1: { rol: RolUsuario.DISENO, activo: true },
  usr_dis2: { rol: RolUsuario.DISENO, activo: true },
  usr_dis_baja: { rol: RolUsuario.DISENO, activo: false },
  usr_adm: { rol: RolUsuario.ADMINISTRADOR, activo: true },
};

function crearPrisma() {
  const prisma: any = {
    pedido: { findFirst: jest.fn().mockResolvedValue(null), findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() },
    cliente: { findUnique: jest.fn().mockResolvedValue({ id: 'cli_1', activo: true }) },
    clienteContacto: { findFirst: jest.fn() },
    usuario: { findUnique: jest.fn(({ where }: any) => Promise.resolve(USUARIOS[where.id] ?? null)) },
    notificacion: { createMany: jest.fn() },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  prisma.pedido.create.mockImplementation(async ({ data }: any) => ({ id: 'ped_1', ...data }));
  prisma.$transaction = jest.fn((operar: any) => operar(prisma));
  return prisma;
}

async function crearServicio(prisma: any): Promise<PedidoService> {
  const modulo = await Test.createTestingModule({
    providers: [PedidoService, AuditoriaService, NotificacionesService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return modulo.get(PedidoService);
}

const recepcionista = { id: 'usr_rec', rol: RolUsuario.RECEPCIONISTA };
const administrador = { id: 'usr_adm', rol: RolUsuario.ADMINISTRADOR };

describe('PedidoService: datos de ficha', () => {
  it('guarda proyecto, deporte, vendedor, código legado y diseñadores', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await servicio.create(
      {
        clienteId: 'cli_1',
        codigoLegado: ' P-2026-006 ',
        nombreProyecto: 'Inca Azul',
        deporte: 'FÚTBOL',
        vendedorExterno: 'Externo',
        disenadorId: 'usr_dis1',
        coDisenadorId: 'usr_dis2',
      },
      recepcionista,
    );

    expect(prisma.pedido.create.mock.calls[0][0].data).toMatchObject({
      codigoLegado: 'P-2026-006',
      nombreProyecto: 'Inca Azul',
      deporte: 'FÚTBOL',
      vendedorExterno: 'Externo',
      disenadorId: 'usr_dis1',
      coDisenadorId: 'usr_dis2',
    });
  });

  it('los campos opcionales ausentes quedan nulos', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await servicio.create({ clienteId: 'cli_1' }, recepcionista);

    expect(prisma.pedido.create.mock.calls[0][0].data).toMatchObject({
      codigoLegado: null,
      nombreProyecto: null,
      deporte: null,
      vendedorExterno: null,
      disenadorId: null,
      coDisenadorId: null,
    });
  });

  it('rechaza un código legado que ya pertenece a otro pedido', async () => {
    const prisma = crearPrisma();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'otro' });
    const servicio = await crearServicio(prisma);

    await expect(servicio.create({ clienteId: 'cli_1', codigoLegado: 'P-2026-001' }, recepcionista)).rejects.toThrow(ConflictException);
    expect(prisma.pedido.create).not.toHaveBeenCalled();
  });

  it('el diseñador debe ser un usuario DISENO activo', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await expect(servicio.create({ clienteId: 'cli_1', disenadorId: 'usr_rec' }, recepcionista)).rejects.toThrow(BadRequestException);
    await expect(servicio.create({ clienteId: 'cli_1', disenadorId: 'usr_dis_baja' }, recepcionista)).rejects.toThrow(BadRequestException);
    await expect(servicio.create({ clienteId: 'cli_1', disenadorId: 'inexistente' }, recepcionista)).rejects.toThrow(BadRequestException);
    expect(prisma.pedido.create).not.toHaveBeenCalled();
  });

  it('el diseñador de apoyo exige principal y debe ser distinto', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await expect(servicio.create({ clienteId: 'cli_1', coDisenadorId: 'usr_dis2' }, recepcionista)).rejects.toThrow(/principal/);
    await expect(
      servicio.create({ clienteId: 'cli_1', disenadorId: 'usr_dis1', coDisenadorId: 'usr_dis1' }, recepcionista),
    ).rejects.toThrow(/distinto/);
  });
});

describe('PedidoService: fecha de ingreso propia', () => {
  it('solo un administrador puede fijar fechaPedido', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await expect(servicio.create({ clienteId: 'cli_1', fechaPedido: '2026-10-01' }, recepcionista)).rejects.toThrow(ForbiddenException);
    expect(prisma.pedido.create).not.toHaveBeenCalled();
  });

  it('un administrador la registra al inicio del día en hora de Lima', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await servicio.create({ clienteId: 'cli_1', responsableInternoId: 'usr_rec', fechaPedido: '2026-10-01' }, administrador);

    expect((prisma.pedido.create.mock.calls[0][0].data.fechaPedido as Date).toISOString()).toBe('2026-10-01T05:00:00.000Z');
  });

  it('rechaza una fecha futura', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await expect(
      servicio.create({ clienteId: 'cli_1', responsableInternoId: 'usr_rec', fechaPedido: '2099-01-01' }, administrador),
    ).rejects.toThrow(/futura/);
  });

  it('la fecha de compromiso se compara con la fecha de ingreso indicada', async () => {
    const prisma = crearPrisma();
    const servicio = await crearServicio(prisma);

    await servicio.create(
      { clienteId: 'cli_1', responsableInternoId: 'usr_rec', fechaPedido: '2026-10-01', fechaCompromiso: '2026-10-10' },
      administrador,
    );
    expect(prisma.pedido.create).toHaveBeenCalledTimes(1);

    await expect(
      servicio.create(
        { clienteId: 'cli_1', responsableInternoId: 'usr_rec', fechaPedido: '2026-10-10', fechaCompromiso: '2026-10-01' },
        administrador,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('PedidoService.update: datos de ficha', () => {
  const abierto = {
    id: 'ped_1',
    clienteId: 'cli_1',
    estado: EstadoPedido.EN_CONFIGURACION,
    fechaPedido: new Date('2026-01-01'),
    disenadorId: null,
    coDisenadorId: null,
  };

  it('actualiza solo los datos de ficha enviados', async () => {
    const prisma = crearPrisma();
    prisma.pedido.findUnique.mockResolvedValue(abierto);
    prisma.pedido.update.mockResolvedValue({});
    const servicio = await crearServicio(prisma);

    await servicio.update('ped_1', { nombreProyecto: 'Nuevo nombre', deporte: 'VÓLEY' }, recepcionista);

    expect(prisma.pedido.update.mock.calls[0][0].data).toEqual({ nombreProyecto: 'Nuevo nombre', deporte: 'VÓLEY' });
  });

  it('permite retirar el diseñador de apoyo con null', async () => {
    const prisma = crearPrisma();
    prisma.pedido.findUnique.mockResolvedValue({ ...abierto, disenadorId: 'usr_dis1', coDisenadorId: 'usr_dis2' });
    prisma.pedido.update.mockResolvedValue({});
    const servicio = await crearServicio(prisma);

    await servicio.update('ped_1', { coDisenadorId: null }, recepcionista);

    expect(prisma.pedido.update.mock.calls[0][0].data).toEqual({ coDisenadorId: null });
  });

  it('no deja un diseñador de apoyo sin principal', async () => {
    const prisma = crearPrisma();
    prisma.pedido.findUnique.mockResolvedValue({ ...abierto, disenadorId: 'usr_dis1', coDisenadorId: 'usr_dis2' });
    const servicio = await crearServicio(prisma);

    await expect(servicio.update('ped_1', { disenadorId: null }, recepcionista)).rejects.toThrow(/principal/);
    expect(prisma.pedido.update).not.toHaveBeenCalled();
  });

  it('el código legado no puede repetirse en otro pedido pero sí conservarse en el mismo', async () => {
    const prisma = crearPrisma();
    prisma.pedido.findUnique.mockImplementation(({ where }: any) =>
      Promise.resolve(where.codigoLegado ? { id: 'ped_otro' } : abierto),
    );
    const servicio = await crearServicio(prisma);

    await expect(servicio.update('ped_1', { codigoLegado: 'P-2026-002' }, recepcionista)).rejects.toThrow(ConflictException);

    prisma.pedido.findUnique.mockImplementation(({ where }: any) =>
      Promise.resolve(where.codigoLegado ? { id: 'ped_1' } : abierto),
    );
    prisma.pedido.update.mockResolvedValue({});
    await servicio.update('ped_1', { codigoLegado: 'P-2026-002' }, recepcionista);
    expect(prisma.pedido.update.mock.calls[0][0].data).toEqual({ codigoLegado: 'P-2026-002' });
  });
});

describe('PedidoService.findAll: filtros de ficha', () => {
  it('filtra por deporte y por diseñador principal o de apoyo, y busca también por código legado y proyecto', async () => {
    const prisma = crearPrisma();
    prisma.pedido.findMany.mockResolvedValue([]);
    const servicio = await crearServicio(prisma);

    await servicio.findAll({ deporte: 'fútbol', disenadorId: 'usr_dis1', q: 'inca' });

    const donde = prisma.pedido.findMany.mock.calls[0][0].where;
    expect(donde.deporte).toEqual({ equals: 'fútbol', mode: 'insensitive' });
    expect(donde.AND).toEqual([
      { OR: [{ disenadorId: 'usr_dis1' }, { coDisenadorId: 'usr_dis1' }] },
      {
        OR: [
          { codigo: { contains: 'inca', mode: 'insensitive' } },
          { codigoLegado: { contains: 'inca', mode: 'insensitive' } },
          { nombreProyecto: { contains: 'inca', mode: 'insensitive' } },
          { cliente: { nombreFacturacion: { contains: 'inca', mode: 'insensitive' } } },
        ],
      },
    ]);
  });
});
