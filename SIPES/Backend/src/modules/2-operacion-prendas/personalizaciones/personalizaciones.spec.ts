import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AuditoriaService } from '../../5-auditoria/auditoria/auditoria.service';
import { PersonalizacionesService } from './personalizaciones.service';

const actor = { usuarioId: 'usr_rec' };
const grupo = { id: 'g1', pedidoId: 'p1', tipoProductoId: 'prod1' };

function crearEntorno() {
  const prisma: any = {
    grupo: { findUnique: jest.fn().mockResolvedValue(grupo) },
    ubicacionTipoProducto: { findUnique: jest.fn().mockResolvedValue({ ubicacionId: 'ub1' }) },
    prenda: { findMany: jest.fn() },
    personalizacion: { create: jest.fn().mockResolvedValue({ id: 'per_nueva' }), update: jest.fn().mockResolvedValue({}), findUnique: jest.fn() },
    registroCambio: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'p1' }]),
  };
  prisma.$transaction = jest.fn((operar: any) => operar(prisma));
  return { prisma, servicio: new PersonalizacionesService(prisma, new AuditoriaService(prisma)) };
}

describe('PersonalizacionesService.aplicarAGrupo', () => {
  it('crea la personalización en cada prenda que aún no la tiene', async () => {
    const { prisma, servicio } = crearEntorno();
    prisma.prenda.findMany.mockResolvedValue([
      { id: 'pr1', personalizaciones: [] },
      { id: 'pr2', personalizaciones: [] },
    ]);

    const resultado = await servicio.aplicarAGrupo('g1', { ubicacionId: 'ub1', contenido: ' Insignia de Paris ' }, actor);

    expect(resultado).toEqual({ grupoId: 'g1', ubicacionId: 'ub1', creadas: 2, actualizadas: 0, omitidas: 0 });
    expect(prisma.personalizacion.create).toHaveBeenCalledTimes(2);
    expect(prisma.personalizacion.create.mock.calls[0][0].data).toMatchObject({
      prendaId: 'pr1',
      ubicacionId: 'ub1',
      contenido: 'Insignia de Paris',
      creadoPorUsuarioId: 'usr_rec',
    });
  });

  it('omite las prendas que ya tienen la ubicación y las actualiza solo si se pide reemplazar', async () => {
    const { prisma, servicio } = crearEntorno();
    prisma.prenda.findMany.mockResolvedValue([
      { id: 'pr1', personalizaciones: [{ id: 'per1', contenido: 'Antiguo' }] },
      { id: 'pr2', personalizaciones: [{ id: 'per2', contenido: 'Insignia' }] },
      { id: 'pr3', personalizaciones: [] },
    ]);

    const sinReemplazo = await servicio.aplicarAGrupo('g1', { ubicacionId: 'ub1', contenido: 'Insignia' }, actor);
    expect(sinReemplazo).toMatchObject({ creadas: 1, actualizadas: 0, omitidas: 2 });
    expect(prisma.personalizacion.update).not.toHaveBeenCalled();

    prisma.personalizacion.create.mockClear();
    const conReemplazo = await servicio.aplicarAGrupo('g1', { ubicacionId: 'ub1', contenido: 'Insignia', reemplazar: true }, actor);
    expect(conReemplazo).toMatchObject({ creadas: 1, actualizadas: 1, omitidas: 1 });
    expect(prisma.personalizacion.update.mock.calls[0][0]).toMatchObject({ where: { id: 'per1' }, data: { contenido: 'Insignia' } });
  });

  it('puede limitarse a las prendas de un diseño', async () => {
    const { prisma, servicio } = crearEntorno();
    prisma.prenda.findMany.mockResolvedValue([{ id: 'pr1', personalizaciones: [] }]);

    await servicio.aplicarAGrupo('g1', { ubicacionId: 'ub1', contenido: 'Escudo', disenoId: 'dis_arquero' }, actor);

    expect(prisma.prenda.findMany.mock.calls[0][0].where).toEqual({ grupoId: 'g1', disenoId: 'dis_arquero' });
  });

  it('rechaza grupo inexistente, ubicación incompatible, contenido vacío y grupo sin prendas', async () => {
    const { prisma, servicio } = crearEntorno();

    await expect(servicio.aplicarAGrupo('g1', { ubicacionId: 'ub1', contenido: '   ' }, actor)).rejects.toBeInstanceOf(BadRequestException);

    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue(null);
    await expect(servicio.aplicarAGrupo('g1', { ubicacionId: 'ub9', contenido: 'X' }, actor)).rejects.toThrow(/no es compatible/);

    prisma.ubicacionTipoProducto.findUnique.mockResolvedValue({ ubicacionId: 'ub1' });
    prisma.prenda.findMany.mockResolvedValue([]);
    await expect(servicio.aplicarAGrupo('g1', { ubicacionId: 'ub1', contenido: 'X' }, actor)).rejects.toThrow(/No hay prendas/);

    prisma.grupo.findUnique.mockResolvedValue(null);
    await expect(servicio.aplicarAGrupo('g9', { ubicacionId: 'ub1', contenido: 'X' }, actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.personalizacion.create).not.toHaveBeenCalled();
  });
});
