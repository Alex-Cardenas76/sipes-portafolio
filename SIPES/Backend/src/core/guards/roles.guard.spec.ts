import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolUsuario } from '@prisma/client';
import { RolesGuard } from './roles.guard';

function contexto(user: any): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as any;
}

function crearGuard(rolesRequeridos?: RolUsuario[]) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(rolesRequeridos) } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('permite el acceso cuando la ruta no declara roles', () => {
    expect(crearGuard(undefined).canActivate(contexto({ rol: RolUsuario.DESPACHO }))).toBe(true);
  });

  it('permite el acceso cuando el rol del usuario esta entre los requeridos', () => {
    const guard = crearGuard([RolUsuario.ADMINISTRADOR, RolUsuario.RECEPCIONISTA]);

    expect(guard.canActivate(contexto({ rol: RolUsuario.RECEPCIONISTA }))).toBe(true);
  });

  it('lanza ForbiddenException cuando el rol no esta permitido', () => {
    const guard = crearGuard([RolUsuario.ADMINISTRADOR]);

    expect(() => guard.canActivate(contexto({ rol: RolUsuario.DESPACHO }))).toThrow(ForbiddenException);
  });

  it('lanza ForbiddenException cuando no hay usuario autenticado', () => {
    const guard = crearGuard([RolUsuario.ADMINISTRADOR]);

    expect(() => guard.canActivate(contexto(undefined))).toThrow(ForbiddenException);
  });
});
