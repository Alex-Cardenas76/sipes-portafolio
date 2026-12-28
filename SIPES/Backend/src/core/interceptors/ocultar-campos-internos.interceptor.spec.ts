import { of } from 'rxjs';
import { Prisma } from '@prisma/client';
import { OcultarCamposInternosInterceptor, ocultarCamposInternos } from './ocultar-campos-internos.interceptor';

describe('ocultarCamposInternos', () => {
  it('quita los campos internos en cualquier nivel y dentro de arreglos', () => {
    const resultado = ocultarCamposInternos({
      id: 'a',
      actualizadoEn: new Date(),
      grupos: [{ id: 'g', actualizadoEn: new Date(), participantes: [{ id: 'p', actualizadoEn: new Date() }] }],
      enlace: { id: 'e', tokenHash: 'abc' },
      usuario: { id: 'u', passwordHash: 'x' },
    });

    expect(JSON.stringify(resultado)).not.toMatch(/actualizadoEn|tokenHash|passwordHash/);
    expect(resultado).toMatchObject({ id: 'a', grupos: [{ id: 'g', participantes: [{ id: 'p' }] }] });
  });

  it('conserva fechas, decimales y valores primitivos', () => {
    const fecha = new Date('2026-10-21T14:00:00.000Z');
    const valor = new Prisma.Decimal('150.50');

    const resultado: any = ocultarCamposInternos({ creadoEn: fecha, precio: valor, nombre: 'x', nulo: null, cantidad: 3 });

    expect(resultado.creadoEn).toBe(fecha);
    expect(resultado.precio).toBe(valor);
    expect(resultado).toMatchObject({ nombre: 'x', nulo: null, cantidad: 3 });
  });

  it('deja intactos los arreglos de texto y los valores no objeto', () => {
    expect(ocultarCamposInternos(['a', 'b'])).toEqual(['a', 'b']);
    expect(ocultarCamposInternos('texto')).toBe('texto');
    expect(ocultarCamposInternos(null)).toBeNull();
  });
});

describe('OcultarCamposInternosInterceptor', () => {
  it('limpia la respuesta del manejador', (hecho) => {
    const interceptor = new OcultarCamposInternosInterceptor();

    interceptor
      .intercept({} as any, { handle: () => of({ id: 'a', actualizadoEn: 'x' }) })
      .subscribe((respuesta) => {
        expect(respuesta).toEqual({ id: 'a' });
        hecho();
      });
  });
});
