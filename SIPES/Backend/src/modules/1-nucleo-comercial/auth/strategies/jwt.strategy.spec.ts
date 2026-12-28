import { UnauthorizedException } from '@nestjs/common';

process.env.JWT_SECRET = 'secreto-de-prueba';

import { JwtStrategy } from './jwt.strategy';

function crearEstrategia(usuario: any) {
  const prisma: any = { usuario: { findUnique: jest.fn().mockResolvedValue(usuario && { versionSesion: 0, ...usuario }) } };
  const config: any = { getOrThrow: () => process.env.JWT_SECRET };
  return { strategy: new JwtStrategy(prisma, config), prisma };
}

describe('JwtStrategy.validate', () => {
  it('toma el rol vigente de la base y no el del token', async () => {
    const { strategy } = crearEstrategia({
      id: 'usr_1',
      email: 'a@sublitex.com',
      nombre: 'A',
      rol: 'DISENO',
      activo: true,
    });

    const actor = await strategy.validate({ sub: 'usr_1', email: 'a@sublitex.com', rol: 'ADMINISTRADOR' });

    expect(actor.rol).toBe('DISENO');
  });

  it('consulta al usuario por el sub del token', async () => {
    const { strategy, prisma } = crearEstrategia({ id: 'usr_1', activo: true });

    await strategy.validate({ sub: 'usr_1', email: 'a@sublitex.com', rol: 'DISENO' });

    expect(prisma.usuario.findUnique.mock.calls[0][0].where).toEqual({ id: 'usr_1' });
  });

  it('rechaza una cuenta inactiva', async () => {
    const { strategy } = crearEstrategia({ id: 'usr_1', activo: false });

    await expect(
      strategy.validate({ sub: 'usr_1', email: 'a@sublitex.com', rol: 'DISENO' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza un usuario inexistente', async () => {
    const { strategy } = crearEstrategia(null);

    await expect(
      strategy.validate({ sub: 'usr_x', email: 'a@sublitex.com', rol: 'DISENO' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
