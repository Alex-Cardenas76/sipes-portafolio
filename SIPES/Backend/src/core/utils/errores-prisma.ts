import { Prisma } from '@prisma/client';

/** Verdadero si el error es una violación de unicidad (P2002), opcionalmente sobre un campo concreto. */
export function esViolacionUnica(error: unknown, campo?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return false;
  if (!campo) return true;
  return String(error.meta?.target ?? '').includes(campo);
}
