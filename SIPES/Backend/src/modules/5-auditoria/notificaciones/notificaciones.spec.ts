import { NotFoundException } from '@nestjs/common';
import { RolUsuario, TipoNotificacion } from '@prisma/client';
import { NotificacionesService } from './notificaciones.service';
import { AuditoriaService } from '../auditoria/auditoria.service';

function crearEntorno() {
  const prisma: any = {
    usuario: { findMany: jest.fn().mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]) },
    pedido: { findUnique: jest.fn().mockResolvedValue({ responsableInternoId: 'u1' }) },
    notificacion: {
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 3 }),
    },
    enlaceClientePedido: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return { prisma, servicio: new NotificacionesService(prisma, new AuditoriaService(prisma)) };
}

describe('Avisos de un pedido', () => {
  it.each(Object.values(RolUsuario))('limita la consulta y el marcado masivo por pedido y destinatario (%s)', async (rol) => {
    const { prisma, servicio } = crearEntorno();
    await servicio.listar('u1', rol, true, 'ped_1');
    await servicio.marcarTodasLeidas('u1', rol, 'ped_1');

    const where = prisma.notificacion.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ pedidoId: 'ped_1', destinatarioId: 'u1', leidaEn: null });
    if (rol === RolUsuario.RECEPCIONISTA) expect(where.pedido).toEqual({ responsableInternoId: 'u1' });
    if (rol === RolUsuario.DISENO) expect(where.pedido.OR).toContainEqual({ coDisenadorId: 'u1' });
    expect(prisma.notificacion.updateMany.mock.calls[0][0].where).toEqual(where);
  });

  it('rechaza marcar un aviso que no se encuentra en el pedido indicado', async () => {
    const { prisma, servicio } = crearEntorno();
    prisma.notificacion.findFirst.mockResolvedValue(null);
    await expect(servicio.marcarLeida('n1', 'u1', RolUsuario.ADMINISTRADOR, 'ped_1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.notificacion.findFirst.mock.calls[0][0].where).toEqual({ id: 'n1', destinatarioId: 'u1', pedidoId: 'ped_1' });
    expect(prisma.notificacion.update).not.toHaveBeenCalled();
  });
});

describe('NotificacionesService.notificar', () => {
  it.each([
    [TipoNotificacion.PREPARACION_PARA_REVISION, [RolUsuario.RECEPCIONISTA]],
    [TipoNotificacion.PREPARACION_OBSERVADA, [RolUsuario.DISENO]],
    [TipoNotificacion.BLOQUE_REABIERTO, [RolUsuario.DISENO]],
    [TipoNotificacion.ENLACE_EXPIRADO, [RolUsuario.RECEPCIONISTA]],
    [TipoNotificacion.PEDIDO_CANCELADO, [RolUsuario.DISENO, RolUsuario.OPERARIO_PRODUCCION]],
  ])('%s llega a los roles que corresponden y solo a usuarios activos', async (tipo, roles) => {
    const { servicio, prisma } = crearEntorno();

    await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo, mensaje: 'Aviso' });

    const filtro = prisma.usuario.findMany.mock.calls[0][0].where;
    expect(filtro.activo).toBe(true);
    expect(filtro.rol.in).toEqual(roles);
  });

  it('no avisa al autor de la acción y crea un aviso por destinatario', async () => {
    const { servicio, prisma } = crearEntorno();

    const resultado = await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.BLOQUE_REABIERTO, mensaje: 'Se reabrió Lista', entidad: 'BloquePedido', entidadId: 'blo_1', autorId: 'usr_rec' });

    expect(prisma.usuario.findMany.mock.calls[0][0].where.id).toEqual({ not: 'usr_rec' });
    expect(prisma.notificacion.createMany.mock.calls[0][0].data).toEqual([
      { pedidoId: 'ped_1', destinatarioId: 'u1', tipo: 'BLOQUE_REABIERTO', entidad: 'BloquePedido', entidadId: 'blo_1', mensaje: 'Se reabrió Lista' },
      { pedidoId: 'ped_1', destinatarioId: 'u2', tipo: 'BLOQUE_REABIERTO', entidad: 'BloquePedido', entidadId: 'blo_1', mensaje: 'Se reabrió Lista' },
    ]);
    expect(resultado.creadas).toBe(2);
  });

  it('dirige los avisos de recepción únicamente al responsable del pedido', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.usuario.findMany.mockResolvedValue([{ id: 'rec_responsable' }]);
    prisma.pedido.findUnique.mockResolvedValue({ responsableInternoId: 'rec_responsable' });

    await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PREPARACION_PARA_REVISION, mensaje: 'Revisar' });

    expect(prisma.usuario.findMany.mock.calls[0][0].where.OR).toEqual([{ rol: RolUsuario.RECEPCIONISTA, id: 'rec_responsable' }]);
    expect(prisma.notificacion.createMany.mock.calls[0][0].data.map((aviso: any) => aviso.destinatarioId)).toEqual(['rec_responsable']);
  });
  it('avisa de producción finalizada solo al recepcionista responsable', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue({ responsableInternoId: 'rec_1' });
    prisma.usuario.findMany.mockResolvedValue([{ id: 'rec_1' }]);
    await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PRODUCCION_FINALIZADA, mensaje: 'Producción finalizada' });
    expect(prisma.usuario.findMany.mock.calls[0][0].where.OR).toEqual([{ rol: RolUsuario.RECEPCIONISTA, id: 'rec_1' }]);
    expect(prisma.notificacion.createMany.mock.calls[0][0].data.map((aviso: any) => aviso.destinatarioId)).toEqual(['rec_1']);
  });

  it('dirige el aviso a los diseñadores asignados', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue({ responsableInternoId: 'rec_1', disenadorId: 'dis_1', coDisenadorId: 'dis_2' });

    await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.BLOQUE_REABIERTO, mensaje: 'Reabierto' });

    expect(prisma.usuario.findMany.mock.calls[0][0].where.OR).toEqual([
      { rol: RolUsuario.DISENO, id: { in: ['dis_1', 'dis_2'] } },
    ]);
  });

  it('notifica la aprobación solo a los dos diseñadores asignados', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue({ disenadorId: 'dis_1', coDisenadorId: 'dis_2' });
    prisma.usuario.findMany.mockResolvedValue([{ id: 'dis_1' }, { id: 'dis_2' }]);
    await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PREPARACION_APROBADA, mensaje: 'Aprobada' });
    expect(prisma.usuario.findMany.mock.calls[0][0].where.OR).toEqual([{ rol: RolUsuario.DISENO, id: { in: ['dis_1', 'dis_2'] } }]);
    expect(prisma.notificacion.createMany.mock.calls[0][0].data.map((aviso: any) => aviso.destinatarioId)).toEqual(['dis_1', 'dis_2']);
  });

  it('no difunde la aprobación cuando no hay diseñador asignado', async () => {
    const { servicio, prisma } = crearEntorno();
    const resultado = await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PREPARACION_APROBADA, mensaje: 'Aprobada' });
    expect(resultado.creadas).toBe(0);
    expect(prisma.usuario.findMany).not.toHaveBeenCalled();
  });

  it('oculta avisos antiguos de Diseño de pedidos asignados a otras personas', async () => {
    const { servicio, prisma } = crearEntorno();
    await servicio.listar('dis_1', RolUsuario.DISENO, true);
    expect(prisma.notificacion.findMany.mock.calls[0][0].where.pedido.OR).toEqual([
      { disenadorId: 'dis_1' }, { coDisenadorId: 'dis_1' }, { disenadorId: null, coDisenadorId: null },
    ]);
  });
  it('sin destinatarios no escribe nada', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.usuario.findMany.mockResolvedValue([]);

    const resultado = await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PEDIDO_CANCELADO, mensaje: 'x' });

    expect(resultado.creadas).toBe(0);
    expect(prisma.notificacion.createMany).not.toHaveBeenCalled();
  });
});

describe('Preparaciones disponibles', () => {
  it('lista solo pedidos en diseño que aún no tienen diseñador', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findMany = jest.fn().mockResolvedValue([]);
    await servicio.preparacionesDisponibles();
    expect(prisma.pedido.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { estado: 'EN_DISENO', disenadorId: null },
    }));
  });

  it('solo permite que una persona tome el mismo pedido en solicitudes simultáneas', async () => {
    const pedido = { estado: 'EN_DISENO', disenadorId: null as string | null };
    const tx: any = {
      pedido: {
        findUnique: jest.fn(async () => ({ ...pedido })),
        update: jest.fn(async ({ data }: any) => { pedido.disenadorId = data.disenadorId; }),
      },
    };
    let anterior: Promise<unknown> = Promise.resolve();
    const auditoria: any = {
      transaccion: jest.fn((_id, _actor, operacion) => {
        const actual = anterior.then(() => operacion(tx));
        anterior = actual.catch(() => undefined);
        return actual;
      }),
    };
    const servicio = new NotificacionesService({} as any, auditoria);
    const resultados = await Promise.allSettled([
      servicio.tomarPreparacion('ped_1', 'dis_1'),
      servicio.tomarPreparacion('ped_1', 'dis_2'),
    ]);
    expect(resultados.filter((resultado) => resultado.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((resultado) => resultado.status === 'rejected')).toHaveLength(1);
    expect(tx.pedido.update).toHaveBeenCalledTimes(1);
    expect(pedido.disenadorId).toBe('dis_1');
  });

  it('no toma un pedido que dejó de estar en diseño', async () => {
    const tx: any = { pedido: { findUnique: jest.fn().mockResolvedValue({ estado: 'EN_PRODUCCION', disenadorId: null }), update: jest.fn() } };
    const auditoria: any = { transaccion: jest.fn((_id, _actor, operacion) => operacion(tx)) };
    const servicio = new NotificacionesService({} as any, auditoria);
    await expect(servicio.tomarPreparacion('ped_1', 'dis_1')).rejects.toThrow('ya no está disponible');
    expect(tx.pedido.update).not.toHaveBeenCalled();
  });

  it('envía el aviso de preparación lista a los dos diseñadores asignados', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue({ responsableInternoId: 'rec', disenadorId: 'dis_1', coDisenadorId: 'dis_2' });
    await servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PREPARACION_LISTA_DISENO, mensaje: 'Preparación lista' });
    expect(prisma.usuario.findMany.mock.calls[0][0].where.OR).toEqual([
      { rol: RolUsuario.DISENO, id: { in: ['dis_1', 'dis_2'] } },
    ]);
  });

  it('no crea avisos personales para una preparación sin diseñador', async () => {
    const { servicio, prisma } = crearEntorno();
    await expect(servicio.notificar(prisma, { pedidoId: 'ped_1', tipo: TipoNotificacion.PREPARACION_LISTA_DISENO, mensaje: 'Preparación lista' })).resolves.toEqual({ creadas: 0 });
    expect(prisma.usuario.findMany).not.toHaveBeenCalled();
  });
});
describe('NotificacionesService enlaces vencidos', () => {
  it('avisa una sola vez por enlace vencido', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.enlaceClientePedido.findMany.mockResolvedValue([
      { id: 'enl_1', pedidoId: 'ped_1', pedido: { codigo: 'SUB-000001', responsableInternoId: 'u1' } },
      { id: 'enl_2', pedidoId: 'ped_2', pedido: { codigo: 'SUB-000002', responsableInternoId: 'u1' } },
    ]);
    prisma.notificacion.findMany.mockResolvedValue([{ entidadId: 'enl_1', destinatarioId: 'u1' }]);

    const resultado = await servicio.notificarEnlacesExpirados();

    expect(resultado.creadas).toBe(2);
    expect(prisma.notificacion.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.notificacion.createMany.mock.calls[0][0].data[0]).toMatchObject({ pedidoId: 'ped_2', tipo: 'ENLACE_EXPIRADO', entidadId: 'enl_2' });
  });

  it('avisa al nuevo responsable si el aviso anterior pertenecía a otra persona', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.enlaceClientePedido.findMany.mockResolvedValue([
      { id: 'enl_1', pedidoId: 'ped_1', pedido: { codigo: 'SUB-1', responsableInternoId: 'u1' } },
    ]);
    prisma.notificacion.findMany.mockResolvedValue([{ entidadId: 'enl_1', destinatarioId: 'otro' }]);

    await servicio.notificarEnlacesExpirados();

    expect(prisma.notificacion.createMany).toHaveBeenCalledTimes(1);
  });
  it('solo Recepción dispara la revisión de enlaces al listar', async () => {
    const { servicio, prisma } = crearEntorno();

    await servicio.listar('u1', RolUsuario.DISENO, false);
    expect(prisma.enlaceClientePedido.findMany).not.toHaveBeenCalled();
    await servicio.listar('u1', RolUsuario.RECEPCIONISTA, true);
    expect(prisma.enlaceClientePedido.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.notificacion.findMany.mock.calls[1][0].where).toEqual({ destinatarioId: 'u1', pedido: { responsableInternoId: 'u1' }, leidaEn: null });
  });
});

describe('NotificacionesService lectura', () => {
  it('marcar leída solo funciona con una notificación propia', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.notificacion.findFirst.mockResolvedValue(null);

    await expect(servicio.marcarLeida('n1', 'u1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.notificacion.findFirst.mock.calls[0][0].where).toEqual({ id: 'n1', destinatarioId: 'u1' });
    expect(prisma.notificacion.update).not.toHaveBeenCalled();
  });

  it('marcar todas afecta solo las no leídas del usuario', async () => {
    const { servicio, prisma } = crearEntorno();

    const resultado = await servicio.marcarTodasLeidas('u1');

    expect(resultado.marcadas).toBe(3);
    expect(prisma.notificacion.updateMany.mock.calls[0][0].where).toEqual({ destinatarioId: 'u1', leidaEn: null });
  });
});
