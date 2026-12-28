import { Prisma } from '@prisma/client';
import { esViolacionUnica } from './errores-prisma';

function errorPrisma(code: string, target?: string[]) {
  return new Prisma.PrismaClientKnownRequestError('fallo', { code, clientVersion: 'prueba', meta: target ? { target } : undefined });
}

describe('esViolacionUnica', () => {
  it('reconoce P2002 con o sin campo', () => {
    expect(esViolacionUnica(errorPrisma('P2002', ['codigo']))).toBe(true);
    expect(esViolacionUnica(errorPrisma('P2002', ['codigo']), 'codigo')).toBe(true);
    expect(esViolacionUnica(errorPrisma('P2002'))).toBe(true);
  });

  it('distingue otro campo, otro código y errores ajenos', () => {
    expect(esViolacionUnica(errorPrisma('P2002', ['nombre']), 'codigo')).toBe(false);
    expect(esViolacionUnica(errorPrisma('P2025', ['codigo']))).toBe(false);
    expect(esViolacionUnica(new Error('P2002'))).toBe(false);
    expect(esViolacionUnica(undefined)).toBe(false);
  });
});
