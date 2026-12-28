import { Prisma } from '@prisma/client';
import { diferenciasEntre, resumirFila } from './resumen-fila';

describe('resumirFila', () => {
  it('conserva valores simples, convierte fechas y decimales y descarta objetos anidados', () => {
    const resumen = resumirFila({
      id: 'a',
      numero: 10,
      activo: true,
      nota: null,
      creadoEn: new Date('2026-10-21T14:00:00.000Z'),
      valor: new Prisma.Decimal('150'),
      participante: { id: 'p' },
      excepciones: [{ id: 'e' }],
    });

    expect(resumen).toEqual({
      id: 'a',
      numero: 10,
      activo: true,
      nota: null,
      creadoEn: '2026-10-21T14:00:00.000Z',
      valor: '150.00',
    });
  });

  it('omite campos internos', () => {
    const resumen = resumirFila({ id: 'a', actualizadoEn: new Date(), passwordHash: 'x', tokenHash: 'y' });

    expect(resumen).toEqual({ id: 'a' });
  });

  it('devuelve un resumen vacío para una fila ausente', () => {
    expect(resumirFila(null)).toEqual({});
    expect(resumirFila(undefined)).toEqual({});
  });
});

describe('diferenciasEntre', () => {
  it('lista solo los campos que cambian, ordenados por nombre', () => {
    const diferencias = diferenciasEntre(
      { id: 'a', numero: '10', talla: 'M', nombre: 'UNO' },
      { id: 'a', numero: '7', talla: 'L', nombre: 'UNO' },
    );

    expect(diferencias).toEqual([
      { campo: 'numero', anterior: '10', nuevo: '7' },
      { campo: 'talla', anterior: 'M', nuevo: 'L' },
    ]);
  });

  it('trata un valor que aparece o desaparece como cambio contra null', () => {
    expect(diferenciasEntre({ id: 'a', nota: null }, { id: 'a', nota: 'urgente' })).toEqual([
      { campo: 'nota', anterior: null, nuevo: 'urgente' },
    ]);
    expect(diferenciasEntre({ id: 'a', nota: 'x' }, { id: 'a', nota: null })).toEqual([
      { campo: 'nota', anterior: 'x', nuevo: null },
    ]);
  });

  it('no reporta cambios cuando la fila no cambia, aunque cambie actualizadoEn', () => {
    expect(
      diferenciasEntre(
        { id: 'a', numero: '1', actualizadoEn: new Date('2026-01-01') },
        { id: 'a', numero: '1', actualizadoEn: new Date('2026-02-01') },
      ),
    ).toEqual([]);
  });
});
