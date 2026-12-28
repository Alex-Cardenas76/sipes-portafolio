import { compararSnapshots } from './comparar-snapshots';

const base = {
  datos: {
    grupos: [
      {
        id: 'g1',
        participantes: [
          { id: 'p1', prendas: [{ id: 'pr1', numero: '10', talla: { id: 't1', codigo: 'M' } }] },
        ],
      },
    ],
  },
};

describe('compararSnapshots', () => {
  it('no reporta diferencias entre snapshots iguales', () => {
    expect(compararSnapshots(base, JSON.parse(JSON.stringify(base)))).toEqual({
      agregados: [],
      eliminados: [],
      modificados: [],
    });
  });

  it('detecta un valor modificado identificando la entidad por su id', () => {
    const actual = JSON.parse(JSON.stringify(base));
    actual.datos.grupos[0].participantes[0].prendas[0].numero = '7';

    const resultado = compararSnapshots(base, actual);

    expect(resultado.modificados).toEqual([
      { ruta: 'datos.grupos[id=g1].participantes[id=p1].prendas[id=pr1].numero', antes: '10', despues: '7' },
    ]);
    expect(resultado.agregados).toEqual([]);
    expect(resultado.eliminados).toEqual([]);
  });

  it('detecta una prenda agregada', () => {
    const actual = JSON.parse(JSON.stringify(base));
    actual.datos.grupos[0].participantes[0].prendas.push({ id: 'pr2', numero: '11', talla: null });

    const resultado = compararSnapshots(base, actual);

    expect(resultado.agregados).toEqual(
      expect.arrayContaining([
        'datos.grupos[id=g1].participantes[id=p1].prendas[id=pr2].id',
        'datos.grupos[id=g1].participantes[id=p1].prendas[id=pr2].numero',
      ]),
    );
    expect(resultado.eliminados).toEqual([]);
  });

  it('detecta una prenda eliminada', () => {
    const actual = JSON.parse(JSON.stringify(base));
    actual.datos.grupos[0].participantes[0].prendas = [];

    const resultado = compararSnapshots(base, actual);

    expect(resultado.eliminados).toContain('datos.grupos[id=g1].participantes[id=p1].prendas[id=pr1].numero');
  });

  it('no depende del orden de los elementos de un arreglo', () => {
    const a = { datos: { colores: [{ colorId: 'c1', rol: 'BASE', nombre: 'Azul' }, { colorId: 'c2', rol: 'DETALLE', nombre: 'Rojo' }] } };
    const b = { datos: { colores: [{ colorId: 'c2', rol: 'DETALLE', nombre: 'Rojo' }, { colorId: 'c1', rol: 'BASE', nombre: 'Azul' }] } };

    expect(compararSnapshots(a, b)).toEqual({ agregados: [], eliminados: [], modificados: [] });
  });
});
