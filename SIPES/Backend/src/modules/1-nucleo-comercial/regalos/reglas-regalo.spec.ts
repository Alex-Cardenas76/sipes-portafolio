import { TipoRegalo } from '@prisma/client';
import {
  advertenciasDeRegalo,
  cantidadAcordada,
  incumplimientosDeRegalo,
  maximoDeRegalos,
  totalDeRegalos,
} from './reglas-regalo';

const camisetas = (cantidad: number) => ({ tipo: TipoRegalo.CAMISETA, cantidad });
const cintas = (cantidad: number) => ({ tipo: TipoRegalo.CINTA_CAPITAN, cantidad });
const banderolas = (cantidad: number) => ({ tipo: TipoRegalo.BANDEROLA, cantidad });

describe('maximoDeRegalos (un regalo por cada 12 productos de venta)', () => {
  it.each([
    [0, 0],
    [11, 0],
    [12, 1],
    [23, 1],
    [24, 2],
    [35, 2],
    [36, 3],
    [120, 10],
  ])('con %i productos el máximo es %i', (productos, maximo) => {
    expect(maximoDeRegalos(productos)).toBe(maximo);
  });
});

describe('totales de lo acordado', () => {
  it('suma todas las cantidades sin importar el tipo', () => {
    expect(totalDeRegalos([camisetas(2), cintas(1), banderolas(1)])).toBe(4);
    expect(totalDeRegalos([])).toBe(0);
  });

  it('da la cantidad acordada de un tipo, o cero si no se acordó', () => {
    expect(cantidadAcordada([camisetas(2), cintas(1)], TipoRegalo.CAMISETA)).toBe(2);
    expect(cantidadAcordada([camisetas(2)], TipoRegalo.BANDEROLA)).toBe(0);
  });
});

describe('incumplimientosDeRegalo', () => {
  it('sin regalos acordados no hay nada que revisar, aunque haya menos de 12 productos', () => {
    expect(incumplimientosDeRegalo({ productosDeVenta: 5, acordados: [], camisetasRegistradas: 0 })).toEqual([]);
  });

  it('acepta acordar menos regalos que el máximo y repetir el mismo tipo', () => {
    expect(incumplimientosDeRegalo({ productosDeVenta: 24, acordados: [camisetas(2)], camisetasRegistradas: 2 })).toEqual([]);
    expect(incumplimientosDeRegalo({ productosDeVenta: 36, acordados: [cintas(1)], camisetasRegistradas: 0 })).toEqual([]);
  });

  it('rechaza lo acordado por encima del máximo', () => {
    const resultado = incumplimientosDeRegalo({ productosDeVenta: 23, acordados: [camisetas(1), cintas(1)], camisetasRegistradas: 1 });

    expect(resultado).toEqual(['Se acordaron 2 regalos y para 23 productos de venta el máximo es 1; revise lo acordado.']);
  });

  it('con menos de 12 productos no se puede acordar ningún regalo', () => {
    const resultado = incumplimientosDeRegalo({ productosDeVenta: 11, acordados: [banderolas(1)], camisetasRegistradas: 0 });

    expect(resultado[0]).toContain('el máximo es 0');
  });

  it('rechaza más camisetas de regalo registradas que acordadas', () => {
    const resultado = incumplimientosDeRegalo({ productosDeVenta: 24, acordados: [camisetas(1)], camisetasRegistradas: 2 });

    expect(resultado).toEqual(['Hay 2 camisetas de regalo registradas y solo 1 acordada; acuerde el regalo o quite la prenda.']);
  });

  it('una camiseta de regalo sin ningún acuerdo también se rechaza', () => {
    const resultado = incumplimientosDeRegalo({ productosDeVenta: 24, acordados: [], camisetasRegistradas: 1 });

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toContain('solo 0 acordadas');
  });

  it('informa los dos incumplimientos a la vez', () => {
    const resultado = incumplimientosDeRegalo({ productosDeVenta: 12, acordados: [camisetas(2)], camisetasRegistradas: 3 });

    expect(resultado).toHaveLength(2);
  });
});

describe('advertenciasDeRegalo', () => {
  it('avisa cuando se acordó una camiseta de regalo y aún no se registró la prenda', () => {
    const resultado = advertenciasDeRegalo({ productosDeVenta: 24, acordados: [camisetas(2)], camisetasRegistradas: 1 });

    expect(resultado).toEqual(['Se acordaron 2 camisetas de regalo y falta registrar 1 prenda de tipo regalo en la Lista.']);
  });

  it('no avisa si todas las camisetas acordadas ya tienen su prenda, ni por cintas y banderolas', () => {
    expect(advertenciasDeRegalo({ productosDeVenta: 24, acordados: [camisetas(1), cintas(1)], camisetasRegistradas: 1 })).toEqual([]);
    expect(advertenciasDeRegalo({ productosDeVenta: 12, acordados: [banderolas(1)], camisetasRegistradas: 0 })).toEqual([]);
  });
});
