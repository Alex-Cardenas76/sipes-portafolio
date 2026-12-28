import { BadRequestException } from '@nestjs/common';
import { resolverFechaAceptacion } from './aceptacion';

const AHORA = new Date('2026-11-11T20:00:00Z');
const EMITIDA = new Date('2026-11-09T15:00:00Z');

describe('resolverFechaAceptacion', () => {
  it('acepta una fecha y hora anteriores al registro', () => {
    const fecha = resolverFechaAceptacion('2026-11-10T14:30:00-05:00', EMITIDA, AHORA);

    expect(fecha.toISOString()).toBe('2026-11-10T19:30:00.000Z');
  });

  it('una fecha sin hora vale el mediodía de Lima', () => {
    const fecha = resolverFechaAceptacion('2026-11-10', EMITIDA, AHORA);

    expect(fecha.toISOString()).toBe('2026-11-10T17:00:00.000Z');
  });

  it('la fecha de hoy sin hora vale el momento actual, para no quedar en el futuro', () => {
    const manana = new Date('2026-11-11T14:00:00Z');

    expect(resolverFechaAceptacion('2026-11-11', EMITIDA, manana).getTime()).toBe(manana.getTime());
  });

  it('rechaza una fecha futura', () => {
    expect(() => resolverFechaAceptacion('2026-11-12', EMITIDA, AHORA)).toThrow('no puede ser futura');
    expect(() => resolverFechaAceptacion('2026-11-11T20:00:01Z', EMITIDA, AHORA)).toThrow(BadRequestException);
  });

  it('rechaza una fecha anterior al día de emisión de la confirmación', () => {
    expect(() => resolverFechaAceptacion('2026-11-08', EMITIDA, AHORA)).toThrow('anterior a la emisión');
  });

  it('acepta la aceptación el mismo día de la emisión aunque sea antes de la hora emitida', () => {
    expect(() => resolverFechaAceptacion('2026-11-09T08:00:00-05:00', EMITIDA, AHORA)).not.toThrow();
  });

  it('rechaza un texto que no es una fecha', () => {
    expect(() => resolverFechaAceptacion('ayer', EMITIDA, AHORA)).toThrow('no es válida');
  });

  it('sin fecha de emisión conocida solo valida que no sea futura', () => {
    expect(() => resolverFechaAceptacion('2020-01-01', null, AHORA)).not.toThrow();
  });
});
