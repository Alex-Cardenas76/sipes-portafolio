import { SetMetadata } from '@nestjs/common';
import { RolUsuario } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RolUsuario[]) => SetMetadata(ROLES_KEY, roles);

export const ROLES_ADMIN = [RolUsuario.ADMINISTRADOR];

export const ROLES_COORDINACION = [
  RolUsuario.ADMINISTRADOR,
  RolUsuario.RECEPCIONISTA,
];

export const ROLES_COMERCIAL = [
  RolUsuario.ADMINISTRADOR,
  RolUsuario.RECEPCIONISTA,
];

export const ROLES_GESTION_LISTA = [
  RolUsuario.ADMINISTRADOR,
  RolUsuario.RECEPCIONISTA,
];

export const ROLES_DISENO = [
  RolUsuario.ADMINISTRADOR,
  RolUsuario.DISENO,
];

export const ROLES_GESTION_DISENO = [
  RolUsuario.ADMINISTRADOR,
  RolUsuario.RECEPCIONISTA,
  RolUsuario.DISENO,
];

export const ROLES_DISENO_APROBACION = [
  RolUsuario.ADMINISTRADOR,
  RolUsuario.RECEPCIONISTA,
];

export const ROLES_ACUSE_DISENO = [RolUsuario.ADMINISTRADOR, RolUsuario.DISENO];

export const ROLES_TODOS = Object.values(RolUsuario) as RolUsuario[];
