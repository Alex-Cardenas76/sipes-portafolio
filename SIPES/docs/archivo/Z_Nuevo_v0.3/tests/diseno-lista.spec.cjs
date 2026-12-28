const {
  versionVisualAprobable,
  colorCompleto,
  disenoCerrable,
  disenoCompatibleConProducto,
  preparacionCubreDisenos,
  congelarColor,
} = require('./reglas-dominio.cjs');

describe('R-D: diseño estable, versión visual y colores', () => {
  test('la aprobación visual no depende de HEX/CMYK', () => {
    expect(versionVisualAprobable({ imagenUrl: '/mockups/v2.webp', colores: [] })).toBe(true);
  });

  test('el cierre de Diseño exige versión aprobada, compatibilidad y paleta completa', () => {
    const base = {
      versionAprobadaId: 'dv-2',
      tiposProductoPermitidos: ['CAMISETA', 'CONJUNTO'],
      colores: [{ hex: '#00AEEF', c: 100, m: 20, y: 0, k: 0 }],
    };
    expect(disenoCerrable(base)).toBe(true);
    expect(disenoCerrable({ ...base, colores: [{ hex: '#00AEEF' }] })).toBe(false);
    expect(disenoCerrable({ ...base, tiposProductoPermitidos: [] })).toBe(false);
  });

  test('los cuatro canales CMYK son obligatorios y acotados', () => {
    expect(colorCompleto({ hex: '#FFFFFF', c: 0, m: 0, y: 0, k: 0 })).toBe(true);
    expect(colorCompleto({ hex: '#FFFFFF', c: 0, m: 0, y: 0 })).toBe(false);
    expect(colorCompleto({ hex: '#FFFFFF', c: 101, m: 0, y: 0, k: 0 })).toBe(false);
  });

  test('un mockup solo puede asignarse a productos expresamente compatibles', () => {
    const diseno = { tiposProductoPermitidos: ['CAMISETA'] };
    expect(disenoCompatibleConProducto(diseno, 'CAMISETA')).toBe(true);
    expect(disenoCompatibleConProducto(diseno, 'CONJUNTO')).toBe(false);
  });

  test('una versión conserva sus colores aunque cambie el color reutilizable', () => {
    const color = {
      nombre: 'Azul', codigoHex: '#003366', referenciaFisica: null,
      cmykC: 100, cmykM: 80, cmykY: 30, cmykK: 20,
    };
    const historico = congelarColor(color);
    color.codigoHex = '#FFFFFF';
    expect(historico.codigoHexCongelado).toBe('#003366');
  });

  test('una sola preparación cubre Principal y Alterna con telas distintas', () => {
    const detalles = [
      { disenoId: 'principal', telaValorId: 'dry-fit', imagenPreviewUrl: '/p.png', anchoCm: 180, largoCm: 300 },
      { disenoId: 'alterna', telaValorId: 'microfibra', imagenPreviewUrl: '/a.png', anchoCm: 180, largoCm: 240 },
    ];
    expect(preparacionCubreDisenos(['principal', 'alterna'], detalles)).toBe(true);
    expect(preparacionCubreDisenos(['principal', 'alterna'], detalles.slice(0, 1))).toBe(false);
  });
});
