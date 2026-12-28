const {
  ESTADOS,
  puedeAvanzarNormalmente,
  destinoReapertura,
  puedeCancelar,
  permiteCambiosOperativos,
} = require('./reglas-dominio.cjs');

describe('R-A05/R-A06: estados y avance normal', () => {
  test('conserva Configuración y Recolección entre Borrador y Revisión', () => {
    expect(ESTADOS.slice(0, 5)).toEqual([
      'BORRADOR',
      'EN_CONFIGURACION',
      'EN_RECOLECCION',
      'EN_REVISION',
      'EN_DISENO',
    ]);
    expect(puedeAvanzarNormalmente('BORRADOR', 'EN_CONFIGURACION')).toBe(true);
    expect(puedeAvanzarNormalmente('BORRADOR', 'EN_REVISION')).toBe(false);
  });

  test.each([
    ['EN_DISENO', 'COLA_PRODUCCION'],
    ['COLA_PRODUCCION', 'EN_PRODUCCION'],
    ['EN_PRODUCCION', 'LISTO_PARA_ENTREGA'],
    ['LISTO_PARA_ENTREGA', 'ENTREGADO'],
  ])('permite %s -> %s', (desde, hacia) => {
    expect(puedeAvanzarNormalmente(desde, hacia)).toBe(true);
  });
});

describe('R-A07/R-A08: reapertura', () => {
  test('desde Revisión vuelve a Recolección', () => {
    expect(destinoReapertura('EN_REVISION')).toBe('EN_RECOLECCION');
  });

  test('desde Cola vuelve a Diseño y desde Producción no se reabre', () => {
    expect(destinoReapertura('COLA_PRODUCCION')).toBe('EN_DISENO');
    expect(destinoReapertura('EN_PRODUCCION')).toBeNull();
  });
});

describe('R-K05/R-K06: cancelación y congelamiento', () => {
  test.each(['BORRADOR', 'EN_CONFIGURACION', 'EN_RECOLECCION', 'EN_REVISION'])(
    'Recepción y Administración pueden cancelar en %s',
    (estado) => {
      expect(puedeCancelar(estado, 'RECEPCIONISTA')).toBe(true);
      expect(puedeCancelar(estado, 'ADMINISTRADOR')).toBe(true);
    },
  );

  test('nadie cancela desde Diseño ni Producción', () => {
    expect(puedeCancelar('EN_DISENO', 'ADMINISTRADOR')).toBe(false);
    expect(puedeCancelar('EN_PRODUCCION', 'RECEPCIONISTA')).toBe(false);
  });

  test.each(['EN_PRODUCCION', 'LISTO_PARA_ENTREGA', 'ENTREGADO', 'CANCELADO'])(
    '%s no admite cambios operativos',
    (estado) => expect(permiteCambiosOperativos(estado)).toBe(false),
  );
});
