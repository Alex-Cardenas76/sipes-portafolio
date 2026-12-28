import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { EstadoPedido, Prisma, RolUsuario } from '@prisma/client';
import { PedidoService } from './pedido.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { NotificacionesService } from '../../5-auditoria/notificaciones/notificaciones.service';

function buildPrismaMock() {
  const prisma: any = {
    pedido: { findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() },
    datosEntrega: { findUnique: jest.fn().mockResolvedValue({ modalidad: 'ENVIO_LOCAL' }) },
    entregaRegalo: { findUnique: jest.fn().mockResolvedValue(null) },
    regaloAcordado: { count: jest.fn().mockResolvedValue(0) },
    proforma: { findFirst: jest.fn().mockResolvedValue(null) },
    bloquePedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'ABIERTO' }) },
    cliente: { findUnique: jest.fn() },
    clienteContacto: { findFirst: jest.fn() },
    usuario: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([{ id: 'usr_dis' }]) },
    notificacion: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    registroCambio: { create: jest.fn() },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  prisma.$transaction = jest.fn((operar: any) => operar(prisma));
  return prisma;
}

async function crearServicio(prisma: any): Promise<PedidoService> {
  const moduleRef = await Test.createTestingModule({
    providers: [PedidoService, AuditoriaService, NotificacionesService, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return moduleRef.get(PedidoService);
}

const recepcionista = { id: 'usr_rec', rol: RolUsuario.RECEPCIONISTA };
const administrador = { id: 'usr_adm', rol: RolUsuario.ADMINISTRADOR };
const despacho = { id: 'usr_des', rol: RolUsuario.DESPACHO };

function prepararCreacion(prisma: any) {
  prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_1', activo: true });
  prisma.usuario.findUnique.mockResolvedValue({ rol: RolUsuario.RECEPCIONISTA, activo: true });
  prisma.pedido.findFirst.mockResolvedValue(null);
  prisma.pedido.create.mockImplementation(async ({ data }: any) => ({ id: 'ped_1', ...data }));
}

describe('create', () => {
  it('crea el pedido en BORRADOR con el primer código y responsable el recepcionista que lo crea', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const service = await crearServicio(prisma);

    const pedido = await service.create({ clienteId: 'cli_1' }, recepcionista);

    expect(pedido.codigo).toBe('SUB-000001');
    expect(pedido.estado).toBe(EstadoPedido.BORRADOR);
    expect(pedido.responsableInternoId).toBe('usr_rec');
    expect(pedido.creadoPorId).toBe('usr_rec');
  });

  it('crea el pedido con las indicaciones del cliente', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const service = await crearServicio(prisma);

    const pedido = await service.create({ clienteId: 'cli_1', indicacionesCliente: 'Nombre atrás' }, recepcionista);

    expect(pedido).toMatchObject({ indicacionesCliente: 'Nombre atrás' });
  });

  it('continúa la numeración a partir del último código', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    prisma.pedido.findFirst.mockResolvedValue({ codigo: 'SUB-000841' });
    const service = await crearServicio(prisma);

    const pedido = await service.create({ clienteId: 'cli_1' }, recepcionista);

    expect(pedido.codigo).toBe('SUB-000842');
  });

  it('reintenta con otro código cuando hay colisión de código', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const colision = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: '5.22.0',
      meta: { target: ['codigo'] },
    });
    prisma.pedido.create.mockRejectedValueOnce(colision).mockImplementation(async ({ data }: any) => ({ id: 'p', ...data }));
    const service = await crearServicio(prisma);

    await service.create({ clienteId: 'cli_1' }, recepcionista);

    expect(prisma.pedido.create).toHaveBeenCalledTimes(2);
  });

  it('lanza NotFoundException si el cliente no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.create({ clienteId: 'x' }, recepcionista)).rejects.toThrow(NotFoundException);
  });

  it('rechaza un cliente inactivo', async () => {
    const prisma = buildPrismaMock();
    prisma.cliente.findUnique.mockResolvedValue({ id: 'cli_1', activo: false });
    const service = await crearServicio(prisma);

    await expect(service.create({ clienteId: 'cli_1' }, recepcionista)).rejects.toThrow(BadRequestException);
  });

  it('R-C13: rechaza un contacto que no pertenece al cliente del pedido', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    prisma.clienteContacto.findFirst.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(
      service.create({ clienteId: 'cli_1', contactoClienteId: 'con_ajeno' }, recepcionista),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.clienteContacto.findFirst).toHaveBeenCalledWith({
      where: { id: 'con_ajeno', clienteId: 'cli_1' },
      select: { id: true },
    });
    expect(prisma.pedido.create).not.toHaveBeenCalled();
  });

  it('R-A04: un administrador debe indicar el responsable', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const service = await crearServicio(prisma);

    await expect(service.create({ clienteId: 'cli_1' }, administrador)).rejects.toThrow(BadRequestException);
  });

  it('R-A04: el responsable debe ser un recepcionista activo', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    prisma.usuario.findUnique.mockResolvedValue({ rol: RolUsuario.DISENO, activo: true });
    const service = await crearServicio(prisma);

    await expect(
      service.create({ clienteId: 'cli_1', responsableInternoId: 'usr_dis' }, administrador),
    ).rejects.toThrow(BadRequestException);
  });

  it('R-A10: rechaza una fecha de compromiso que no es posterior a hoy', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const service = await crearServicio(prisma);

    await expect(
      service.create({ clienteId: 'cli_1', fechaCompromiso: '2020-01-01' }, recepcionista),
    ).rejects.toThrow(BadRequestException);
  });

  it('interpreta una fecha sin hora como fin de día en hora de Lima', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const service = await crearServicio(prisma);

    const pedido = await service.create({ clienteId: 'cli_1', fechaCompromiso: '2099-12-31' }, recepcionista);

    expect((pedido.fechaCompromiso as Date).toISOString()).toBe('2100-01-01T04:59:59.999Z');
  });
});

describe('update', () => {
  const abierto = { id: 'ped_1', clienteId: 'cli_1', estado: EstadoPedido.EN_CONFIGURACION, fechaPedido: new Date('2026-01-01') };

  it('lanza NotFoundException si el pedido no existe', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.update('x', { observaciones: 'a' }, recepcionista)).rejects.toThrow(NotFoundException);
  });

  it('rechaza cambios en un pedido terminal', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ ...abierto, estado: EstadoPedido.ENTREGADO });
    const service = await crearServicio(prisma);

    await expect(service.update('ped_1', { observaciones: 'a' }, recepcionista)).rejects.toThrow(ConflictException);
  });

  it('R-C13: valida el contacto contra el cliente del pedido', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(abierto);
    prisma.clienteContacto.findFirst.mockResolvedValue(null);
    const service = await crearServicio(prisma);

    await expect(service.update('ped_1', { contactoClienteId: 'con_ajeno' }, recepcionista)).rejects.toThrow(BadRequestException);
    expect(prisma.pedido.update).not.toHaveBeenCalled();
  });

  it('R-A10: la fecha de compromiso debe ser posterior a la fecha del pedido', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(abierto);
    const service = await crearServicio(prisma);

    await expect(service.update('ped_1', { fechaCompromiso: '2025-12-30' }, recepcionista)).rejects.toThrow(BadRequestException);
  });

  it('actualiza solo los campos enviados', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(abierto);
    prisma.pedido.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.update('ped_1', { observaciones: 'Urgente' }, recepcionista);

    expect(prisma.pedido.update.mock.calls[0][0].data).toEqual({ observaciones: 'Urgente' });
  });

  it('guarda las indicaciones del cliente mientras la confirmación no esté firmada', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(abierto);
    prisma.pedido.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.update('ped_1', { indicacionesCliente: '  Nombre atrás  ' }, recepcionista);

    expect(prisma.pedido.update.mock.calls[0][0].data).toEqual({ indicacionesCliente: 'Nombre atrás' });
  });

  it('no cambia las indicaciones con la confirmación firmada', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue(abierto);
    prisma.proforma.findFirst.mockResolvedValue({ id: 'conf_1' });
    const service = await crearServicio(prisma);

    await expect(service.update('ped_1', { indicacionesCliente: 'Otra' }, recepcionista)).rejects.toThrow(ConflictException);
    expect(prisma.pedido.update).not.toHaveBeenCalled();
  });

});

describe('cambiarEstado', () => {
  function pedidoEn(prisma: any, estado: EstadoPedido) {
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado });
  }

  it('rechaza cancelar por esta operación', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.CANCELADO, recepcionista)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rechaza entregar por esta operación', async () => {
    const prisma = buildPrismaMock();
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.ENTREGADO, despacho)).rejects.toThrow(BadRequestException);
  });

  it('rechaza saltar etapas', async () => {
    const prisma = buildPrismaMock();
    pedidoEn(prisma, EstadoPedido.BORRADOR);
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.EN_REVISION, recepcionista)).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('desde En diseño el retroceso tampoco se hace a mano: solo reabriendo Lista o Diseño', async () => {
    const prisma = buildPrismaMock();
    pedidoEn(prisma, EstadoPedido.EN_DISENO);
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.EN_RECOLECCION, recepcionista)).rejects.toThrow(/reabriendo el bloque/);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('rechaza un retroceso, que solo ocurre al reabrir un bloque', async () => {
    const prisma = buildPrismaMock();
    pedidoEn(prisma, EstadoPedido.EN_REVISION);
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.EN_RECOLECCION, recepcionista)).rejects.toThrow(
      /reabriendo el bloque/,
    );
  });

  it('avanza con la función de la base usando como actor al usuario autenticado', async () => {
    const prisma = buildPrismaMock();
    pedidoEn(prisma, EstadoPedido.BORRADOR);
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.BORRADOR, bloques: [] });
    const service = await crearServicio(prisma);

    await service.cambiarEstado('ped_1', EstadoPedido.EN_CONFIGURACION, recepcionista);

    const [, id, destino, actor] = prisma.$executeRaw.mock.calls[0];
    expect([id, destino, actor]).toEqual(['ped_1', EstadoPedido.EN_CONFIGURACION, 'usr_rec']);
  });

  it('al pasar a Diseño notifica a los diseñadores asignados en la misma transacción', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({
      id: 'ped_1', codigo: 'SUB-000001', estado: EstadoPedido.EN_REVISION,
      responsableInternoId: 'usr_rec', disenadorId: 'dis_1', coDisenadorId: 'dis_2',
    });
    prisma.usuario.findMany.mockResolvedValue([{ id: 'dis_1' }, { id: 'dis_2' }]);
    const service = await crearServicio(prisma);
    await service.avanzarEnTransaccion(prisma, 'ped_1', EstadoPedido.EN_DISENO, recepcionista);

    expect(prisma.notificacion.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ destinatarioId: 'dis_1', tipo: 'PREPARACION_LISTA_DISENO', pedidoId: 'ped_1' }),
        expect.objectContaining({ destinatarioId: 'dis_2', tipo: 'PREPARACION_LISTA_DISENO', pedidoId: 'ped_1' }),
      ]),
    });
    expect(prisma.usuario.findMany.mock.calls[0][0].where.OR).toEqual([
      { rol: RolUsuario.DISENO, id: { in: ['dis_1', 'dis_2'] } },
    ]);
  });
  it('traduce la negativa de la base por falta de autorización a ForbiddenException', async () => {
    const prisma = buildPrismaMock();
    pedidoEn(prisma, EstadoPedido.EN_REVISION);
    prisma.$executeRaw.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('raw', {
        code: 'P2010',
        clientVersion: '5.22.0',
        meta: { code: 'P0001', message: 'ERROR: Usuario no autorizado para pasar el pedido a EN_DISENO' },
      }),
    );
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.EN_DISENO, { id: 'usr_dis', rol: RolUsuario.DISENO })).rejects.toThrow(
      ForbiddenException,
    );
  });
});

describe('cancelar', () => {
  it('rechaza cancelar desde EN_DISENO en adelante', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.EN_DISENO });
    const service = await crearServicio(prisma);

    await expect(service.cancelar('ped_1', 'Ya no lo quiere', recepcionista)).rejects.toThrow(ConflictException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('cancela con la función de la base pasando motivo y actor autenticado', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.EN_REVISION, bloques: [] });
    const service = await crearServicio(prisma);

    await service.cancelar('ped_1', 'Ya no lo quiere', recepcionista);

    const [, id, actor, motivo] = prisma.$executeRaw.mock.calls[0];
    expect([id, actor, motivo]).toEqual(['ped_1', 'usr_rec', 'Ya no lo quiere']);
  });
});

describe('marcarEntregado', () => {
  it('exige que el pedido esté LISTO_PARA_ENTREGA', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.EN_PRODUCCION });
    const service = await crearServicio(prisma);

    await expect(service.marcarEntregado('ped_1', despacho)).rejects.toThrow(BadRequestException);
  });

  it('exige el DNI vigente al confirmar un recojo', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.LISTO_PARA_ENTREGA, bloques: [] });
    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678' });
    const service = await crearServicio(prisma);
    await expect(service.marcarEntregado('ped_1', despacho, '87654321')).rejects.toThrow(/no coincide/);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    await service.marcarEntregado('ped_1', despacho, '12345678');
    expect(prisma.$executeRaw).toHaveBeenCalled();
    expect(prisma.notificacion.createMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.arrayContaining([expect.objectContaining({ tipo: 'RECOJO_ENTREGADO' })]) }));
  });

  it('Recepcionista y Administrador también confirman un recojo en local', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.LISTO_PARA_ENTREGA, bloques: [] });
    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'RECOJO_EN_LOCAL', nombreCompleto: 'Ana Ruiz', dni: '12345678' });
    const service = await crearServicio(prisma);
    await service.marcarEntregado('ped_1', recepcionista, '12345678');
    await service.marcarEntregado('ped_1', { id: 'usr_adm', rol: RolUsuario.ADMINISTRADOR }, '12345678');
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    await expect(service.marcarEntregado('ped_1', { id: 'usr_dis', rol: RolUsuario.DISENO }, '12345678')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('exige entrega a la agencia y recepción para confirmar un envío', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.LISTO_PARA_ENTREGA, bloques: [] });
    const service = await crearServicio(prisma);
    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: null });
    await expect(service.marcarEntregado('ped_1', recepcionista)).rejects.toBeInstanceOf(ForbiddenException);
    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    await expect(service.marcarEntregado('ped_1', despacho)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('un pedido con regalos acordados no se entrega sin registrar el regalo', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.LISTO_PARA_ENTREGA, bloques: [] });
    prisma.regaloAcordado.count.mockResolvedValue(2);
    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    const service = await crearServicio(prisma);

    await expect(service.marcarEntregado('ped_1', recepcionista)).rejects.toThrow(/entrega del regalo/);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();

    prisma.entregaRegalo.findUnique.mockResolvedValue({ id: 'reg_1' });
    await service.marcarEntregado('ped_1', recepcionista);
    expect(prisma.$executeRaw).toHaveBeenCalled();
  });

  it('un pedido sin regalos acordados se entrega sin registro de regalo', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.LISTO_PARA_ENTREGA, bloques: [] });
    prisma.regaloAcordado.count.mockResolvedValue(0);
    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    const service = await crearServicio(prisma);

    await service.marcarEntregado('ped_1', recepcionista);
    expect(prisma.entregaRegalo.findUnique).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).toHaveBeenCalled();
  });

  it('registra la entrega con el usuario autenticado', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.LISTO_PARA_ENTREGA, bloques: [] });
    const service = await crearServicio(prisma);

    prisma.datosEntrega.findUnique.mockResolvedValue({ modalidad: 'ENVIO_LOCAL', entregadoAgenciaEn: new Date() });
    await service.marcarEntregado('ped_1', recepcionista);

    const [, id, destino, actor] = prisma.$executeRaw.mock.calls[0];
    expect([id, destino, actor]).toEqual(['ped_1', EstadoPedido.ENTREGADO, 'usr_rec']);
  });
});

describe('auditoría de cambios', () => {
  it('registra la creación del pedido con el usuario autenticado como autor', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    const service = await crearServicio(prisma);

    await service.create({ clienteId: 'cli_1' }, recepcionista);

    const registro = prisma.registroCambio.create.mock.calls[0][0].data;
    expect(registro).toMatchObject({
      pedidoId: 'ped_1',
      entidad: 'Pedido',
      entidadId: 'ped_1',
      campo: null,
      origen: 'USUARIO',
      autorUsuarioId: 'usr_rec',
      autorEnlaceId: null,
    });
    expect(registro.valorNuevo).toMatchObject({ codigo: 'SUB-000001', estado: EstadoPedido.BORRADOR });
  });

  it('no registra nada si la creación falla', async () => {
    const prisma = buildPrismaMock();
    prepararCreacion(prisma);
    prisma.pedido.create.mockRejectedValue(new Error('fallo'));
    const service = await crearServicio(prisma);

    await expect(service.create({ clienteId: 'cli_1' }, recepcionista)).rejects.toThrow('fallo');
    expect(prisma.registroCambio.create).not.toHaveBeenCalled();
  });

  it('registra un renglón por cada campo que cambia al actualizar', async () => {
    const prisma = buildPrismaMock();
    const abierto = { id: 'ped_1', clienteId: 'cli_1', estado: EstadoPedido.EN_CONFIGURACION, fechaPedido: new Date('2026-01-01') };
    prisma.pedido.findUnique
      .mockResolvedValueOnce(abierto)
      .mockResolvedValueOnce({ ...abierto, observaciones: null })
      .mockResolvedValueOnce({ ...abierto, observaciones: 'Urgente' })
      .mockResolvedValue({ ...abierto, observaciones: 'Urgente', bloques: [] });
    prisma.pedido.update.mockResolvedValue({});
    const service = await crearServicio(prisma);

    await service.update('ped_1', { observaciones: 'Urgente' }, recepcionista);

    expect(prisma.registroCambio.create).toHaveBeenCalledTimes(1);
    expect(prisma.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      entidad: 'Pedido',
      campo: 'observaciones',
      valorNuevo: 'Urgente',
      autorUsuarioId: 'usr_rec',
    });
  });

  it('registra el cambio de estado con el estado anterior y el nuevo', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.BORRADOR });
    const service = await crearServicio(prisma);

    await service.cambiarEstado('ped_1', EstadoPedido.EN_CONFIGURACION, recepcionista);

    expect(prisma.registroCambio.create.mock.calls[0][0].data).toMatchObject({
      entidad: 'Pedido',
      entidadId: 'ped_1',
      campo: 'estado',
      valorAnterior: EstadoPedido.BORRADOR,
      valorNuevo: EstadoPedido.EN_CONFIGURACION,
      origen: 'USUARIO',
      autorUsuarioId: 'usr_rec',
    });
  });

  it('no registra el cambio de estado si la base lo rechaza', async () => {
    const prisma = buildPrismaMock();
    prisma.pedido.findUnique.mockResolvedValue({ id: 'ped_1', estado: EstadoPedido.EN_REVISION });
    prisma.$executeRaw.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('raw', {
        code: 'P2010',
        clientVersion: '5.22.0',
        meta: { code: 'P0001', message: 'ERROR: Usuario no autorizado para pasar el pedido a EN_DISENO' },
      }),
    );
    const service = await crearServicio(prisma);

    await expect(service.cambiarEstado('ped_1', EstadoPedido.EN_DISENO, { id: 'usr_dis', rol: RolUsuario.DISENO })).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.registroCambio.create).not.toHaveBeenCalled();
  });
});
