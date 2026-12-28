import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { CambioCorreoService } from './cambio-correo.service';
import { InvitacionService } from './invitacion.service';

const config: any = { get: jest.fn().mockReturnValue('https://sipes.example.com') };

function prismaMock() {
  return { usuario: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() } };
}

describe('InvitacionService.reenviar', () => {
  const pendiente = { email: 'mal@example.com', activo: false, invitacionHash: 'hash-anterior' };

  function crear(correo: { enviar: jest.Mock }) {
    const prisma = prismaMock();
    prisma.usuario.findUnique.mockResolvedValue(pendiente);
    prisma.usuario.updateMany.mockResolvedValue({ count: 1 });
    return { prisma, servicio: new InvitacionService(prisma as any, config, correo as any) };
  }

  it('corrige el correo, invalida el enlace anterior y envía la invitación al correo nuevo', async () => {
    const correo = { enviar: jest.fn().mockResolvedValue(undefined) };
    const { prisma, servicio } = crear(correo);
    prisma.usuario.findFirst.mockResolvedValue(null);

    await expect(servicio.reenviar('usr_1', ' Bien@Example.com ')).resolves.toEqual({ correoEnviado: true });

    const { where, data } = prisma.usuario.updateMany.mock.calls[0][0];
    expect(where).toMatchObject({ id: 'usr_1', activo: false, invitacionHash: 'hash-anterior' });
    expect(data.email).toBe('bien@example.com');
    expect(data.invitacionHash).not.toBe('hash-anterior');
    expect(correo.enviar).toHaveBeenCalledWith(expect.objectContaining({ destinatario: 'bien@example.com' }));
  });

  it('rechaza un correo que ya pertenece a otra cuenta sin tocar la invitación', async () => {
    const correo = { enviar: jest.fn() };
    const { prisma, servicio } = crear(correo);
    prisma.usuario.findFirst.mockResolvedValue({ id: 'otro' });

    await expect(servicio.reenviar('usr_1', 'ocupado@example.com')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.usuario.updateMany).not.toHaveBeenCalled();
    expect(correo.enviar).not.toHaveBeenCalled();
  });

  it('sin correo nuevo reenvía al mismo correo sin comprobar duplicados', async () => {
    const correo = { enviar: jest.fn().mockResolvedValue(undefined) };
    const { prisma, servicio } = crear(correo);

    await servicio.reenviar('usr_1');

    expect(prisma.usuario.findFirst).not.toHaveBeenCalled();
    expect(correo.enviar).toHaveBeenCalledWith(expect.objectContaining({ destinatario: 'mal@example.com' }));
  });
});

describe('CambioCorreoService.enviarVerificacionesPendientes', () => {
  it('envía el enlace a cada cuenta sin verificar y cuenta envíos, fallos y omisiones', async () => {
    const prisma = prismaMock();
    prisma.usuario.findMany.mockResolvedValue([
      { id: 'a', email: 'a@example.com' },
      { id: 'b', email: 'b@example.com' },
      { id: 'c', email: 'c@example.com' },
    ]);
    prisma.usuario.findUnique.mockImplementation(({ where }: any) =>
      Promise.resolve({ email: `${where.id}@example.com`, activo: where.id !== 'c', correoVerificadoEn: null, cambioCorreoHash: null, versionSesion: 0 }),
    );
    prisma.usuario.findFirst.mockResolvedValue(null);
    prisma.usuario.updateMany.mockResolvedValue({ count: 1 });
    const correo = {
      enviar: jest.fn().mockImplementation(({ destinatario }: any) =>
        destinatario === 'b@example.com' ? Promise.reject(new ServiceUnavailableException()) : Promise.resolve(),
      ),
    };
    const servicio = new CambioCorreoService(prisma as any, config, correo as any);

    await expect(servicio.enviarVerificacionesPendientes()).resolves.toEqual({ enviados: 1, fallidos: 1, omitidas: 1 });

    expect(prisma.usuario.findMany.mock.calls[0][0].where).toEqual({ activo: true, correoVerificadoEn: null });
    expect(prisma.usuario.updateMany.mock.calls.map(([a]: any) => a.data.correoPendiente)).toEqual(['a@example.com', 'b@example.com']);
  });
});
