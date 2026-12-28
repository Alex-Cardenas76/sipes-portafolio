import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { SolicitudesCambioService } from './solicitudes-cambio.service';

const actor = { usuarioId: 'usr_rec' };

function crearEntorno() {
  const tx: any = {
    solicitudCambio: { create: jest.fn().mockResolvedValue({ id: 'sol_1' }), findUnique: jest.fn(), update: jest.fn() },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'ped_1' }]),
  };
  const prisma: any = {
    pedido: { findUnique: jest.fn().mockResolvedValue({ id: 'ped_1' }) },
    prenda: { findFirst: jest.fn() },
    solicitudCambio: { findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    registroCambio: { create: jest.fn() },
    $transaction: jest.fn((operar: any) => operar(tx)),
  };
  return { tx, prisma, servicio: new SolicitudesCambioService(prisma, new AuditoriaService(prisma)) };
}

describe('SolicitudesCambioService.crear', () => {
  it('registra la solicitud ABIERTA con el usuario autenticado como quien la registra', async () => {
    const { servicio, tx, prisma } = crearEntorno();
    prisma.prenda.findFirst.mockResolvedValue({ id: 'pr_1' });
    prisma.solicitudCambio.findUnique.mockResolvedValue({ id: 'sol_1', estado: 'ABIERTA' });

    await servicio.crear('ped_1', { descripcion: ' Cambiar número ', solicitanteNombre: 'Directora', prendaId: 'pr_1' }, actor);

    expect(tx.solicitudCambio.create.mock.calls[0][0].data).toEqual({
      pedidoId: 'ped_1',
      prendaId: 'pr_1',
      descripcion: 'Cambiar número',
      solicitanteNombre: 'Directora',
      solicitadoPorId: 'usr_rec',
    });
    expect(tx.registroCambio.create.mock.calls[0][0].data).toMatchObject({ entidad: 'SolicitudCambio', entidadId: 'sol_1', origen: 'USUARIO' });
  });

  it('rechaza una prenda ajena al pedido y textos vacíos', async () => {
    const { servicio, prisma, tx } = crearEntorno();
    prisma.prenda.findFirst.mockResolvedValue(null);

    await expect(servicio.crear('ped_1', { descripcion: 'x', solicitanteNombre: 'y', prendaId: 'otra' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.crear('ped_1', { descripcion: '   ', solicitanteNombre: 'y' }, actor)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.solicitudCambio.create).not.toHaveBeenCalled();
  });

  it('un pedido inexistente responde 404', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.pedido.findUnique.mockResolvedValue(null);

    await expect(servicio.crear('ped_x', { descripcion: 'x', solicitanteNombre: 'y' }, actor)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('SolicitudesCambioService.atender', () => {
  it('pasa de ABIERTA a ATENDIDA con quien la atendió y la fecha', async () => {
    const { servicio, prisma, tx } = crearEntorno();
    prisma.solicitudCambio.findUnique.mockResolvedValue({ pedidoId: 'ped_1', estado: 'ABIERTA' });
    tx.solicitudCambio.findUnique.mockResolvedValue({ estado: 'ABIERTA' });

    await servicio.atender('sol_1', { usuarioId: 'usr_dis' });

    const cambio = tx.solicitudCambio.update.mock.calls[0][0];
    expect(cambio.where).toEqual({ id: 'sol_1' });
    expect(cambio.data).toMatchObject({ estado: 'ATENDIDA', atendidoPorId: 'usr_dis' });
    expect(cambio.data.atendidoEn).toBeInstanceOf(Date);
  });

  it('una solicitud ya atendida no se vuelve a atender', async () => {
    const { servicio, prisma, tx } = crearEntorno();
    prisma.solicitudCambio.findUnique.mockResolvedValue({ pedidoId: 'ped_1', estado: 'ATENDIDA' });

    await expect(servicio.atender('sol_1', actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.solicitudCambio.update).not.toHaveBeenCalled();
  });

  it('una carrera con otra atención se detecta dentro de la transacción', async () => {
    const { servicio, prisma, tx } = crearEntorno();
    prisma.solicitudCambio.findUnique.mockResolvedValue({ pedidoId: 'ped_1', estado: 'ABIERTA' });
    tx.solicitudCambio.findUnique.mockResolvedValue({ estado: 'ATENDIDA' });

    await expect(servicio.atender('sol_1', actor)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.solicitudCambio.update).not.toHaveBeenCalled();
  });

  it('una solicitud inexistente responde 404', async () => {
    const { servicio, prisma } = crearEntorno();
    prisma.solicitudCambio.findUnique.mockResolvedValue(null);

    await expect(servicio.atender('sol_x', actor)).rejects.toBeInstanceOf(NotFoundException);
  });
});
