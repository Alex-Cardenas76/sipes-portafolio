import { ClaseProducto, clasificarProducto, evaluarMinimos, PrendaParaMinimos, Tela } from './minimos-pedido';

const MICROFIBRA: Tela = { codigo: 'MICROFIBRA', etiqueta: 'Microfibra' };
const PUMA: Tela = { codigo: 'PUMA', etiqueta: 'Puma' };
const DRY_FIT: Tela = { codigo: 'DRY_FIT', etiqueta: 'Dry Fit' };

function prendas(cantidad: number, clase: ClaseProducto, tela: Tela | null, opciones: { obsequio?: boolean } = {}): PrendaParaMinimos[] {
  return Array.from({ length: cantidad }, () => ({ clase, tela, esVenta: !opciones.obsequio, esObsequio: Boolean(opciones.obsequio) }));
}

const MENSAJE_MINIMO = 'El pedido no alcanza el mínimo: al menos una camiseta o un conjunto, 25 pares de mangas, 20 shorts, 20 faldas o 25 pares de medias.';

const incumplimientos = (lista: PrendaParaMinimos[]) => evaluarMinimos(lista).incumplimientos;

describe('clasificarProducto', () => {
  const base = { cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 };

  it('distingue camiseta suelta, conjunto, mangas, short, falda y medias', () => {
    expect(clasificarProducto({ codigo: 'CAMISETA', cantidadCamisetas: 1, ...base }, 'MANGA_SOL')).toBe('CAMISETA_SUELTA');
    expect(clasificarProducto({ codigo: 'CAMISETA_SHORT', cantidadCamisetas: 1, ...base, cantidadShorts: 1 }, 'MANGA_SOL')).toBe('CONJUNTO');
    expect(clasificarProducto({ codigo: 'KIT_COMPLETO', cantidadCamisetas: 1, ...base, cantidadShorts: 1, cantidadParesMedias: 1 }, 'MANGA_SOL')).toBe('CONJUNTO');
    expect(clasificarProducto({ codigo: 'MANGA_SOL', cantidadCamisetas: 0, ...base }, 'MANGA_SOL')).toBe('MANGAS');
    expect(clasificarProducto({ codigo: 'SHORT', cantidadCamisetas: 0, ...base, cantidadShorts: 1 }, 'MANGA_SOL')).toBe('SHORTS');
    expect(clasificarProducto({ codigo: 'FALDA', cantidadCamisetas: 0, ...base, cantidadFaldas: 1 }, 'MANGA_SOL')).toBe('FALDAS');
    expect(clasificarProducto({ codigo: 'MEDIAS', cantidadCamisetas: 0, ...base, cantidadParesMedias: 1 }, 'MANGA_SOL')).toBe('MEDIAS');
  });
});

describe('camisetas y conjuntos sin mínimo por tela (guía final)', () => {
  it('suma prendas de varios grupos y diseños en la misma tela', () => {
    const lista = [...prendas(3, 'CONJUNTO', MICROFIBRA), ...prendas(2, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(7, 'CONJUNTO', MICROFIBRA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('acepta un pedido pequeño de 6 camisetas', () => {
    expect(incumplimientos(prendas(6, 'CAMISETA_SUELTA', MICROFIBRA))).toEqual([]);
  });

  it('acepta un pedido de una sola camiseta', () => {
    expect(incumplimientos(prendas(1, 'CAMISETA_SUELTA', MICROFIBRA))).toEqual([]);
  });

  it('acepta una segunda tela con pocas prendas', () => {
    const lista = [...prendas(15, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(4, 'CAMISETA_SUELTA', DRY_FIT)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('cuenta el arquero como conjunto', () => {
    expect(incumplimientos(prendas(5, 'CONJUNTO', MICROFIBRA))).toEqual([]);
  });

  it('no cuenta obsequios ni muestras', () => {
    expect(incumplimientos(prendas(3, 'CAMISETA_SUELTA', MICROFIBRA, { obsequio: true }))).toEqual([MENSAJE_MINIMO]);
  });

  it('avisa de las prendas sin tela definida', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(2, 'CAMISETA_SUELTA', null)];
    expect(incumplimientos(lista)).toEqual(['Hay 2 prendas sin tela definida; elija la tela del pedido o la del diseño.']);
  });

  it('un pedido vacío no alcanza el mínimo', () => {
    expect(incumplimientos([])).toEqual([MENSAJE_MINIMO]);
  });
});

describe('mangas como producto principal o complemento (D-41)', () => {
  it('acepta mangas en pocas unidades junto a camisetas de la misma tela', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(3, 'MANGAS', MICROFIBRA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('acepta mangas en otra tela si son al menos 2 unidades', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(3, 'MANGAS', PUMA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('rechaza una sola manga en otra tela', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(1, 'MANGAS', PUMA)];
    expect(incumplimientos(lista)).toEqual(['La tela Puma tiene solo 1 par de mangas; un complemento en otra tela necesita al menos 2.']);
  });

  it('acepta 25 pares de mangas con pocas camisetas de la misma tela', () => {
    const lista = [...prendas(25, 'MANGAS', MICROFIBRA), ...prendas(6, 'CAMISETA_SUELTA', MICROFIBRA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('acepta pocas camisetas en otra tela con 25 pares de mangas', () => {
    const lista = [...prendas(25, 'MANGAS', MICROFIBRA), ...prendas(1, 'CAMISETA_SUELTA', PUMA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('pocas mangas sin camisetas no alcanzan el mínimo', () => {
    expect(incumplimientos(prendas(10, 'MANGAS', MICROFIBRA))).toEqual([MENSAJE_MINIMO]);
  });

  it('con camisetas, pocas mangas de la misma tela son válidas', () => {
    const lista = [...prendas(6, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(2, 'MANGAS', MICROFIBRA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('rechaza una segunda tela de mangas con menos de 25 pares cuando las mangas son el producto principal', () => {
    const lista = [...prendas(25, 'MANGAS', MICROFIBRA), ...prendas(10, 'MANGAS', PUMA)];
    expect(incumplimientos(lista)).toEqual(['La tela Puma tiene solo 10 pares de mangas; una segunda tela necesita al menos 25.']);
  });

  it('acepta mangas principales y camisetas principales en telas distintas', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(25, 'MANGAS', PUMA)];
    expect(incumplimientos(lista)).toEqual([]);
  });
});

describe('short, falda y medias vendidos solos', () => {
  it('acepta 20 shorts solos', () => {
    expect(incumplimientos(prendas(20, 'SHORTS', null))).toEqual([]);
  });

  it('rechaza 19 shorts solos', () => {
    expect(incumplimientos(prendas(19, 'SHORTS', null))).toEqual([MENSAJE_MINIMO]);
  });

  it('acepta 20 faldas solas y rechaza 19', () => {
    expect(incumplimientos(prendas(20, 'FALDAS', null))).toEqual([]);
    expect(incumplimientos(prendas(19, 'FALDAS', null))).toHaveLength(1);
  });

  it('acepta 25 pares de medias solos sin tela y rechaza 24', () => {
    expect(incumplimientos(prendas(25, 'MEDIAS', null))).toEqual([]);
    expect(incumplimientos(prendas(24, 'MEDIAS', null))).toHaveLength(1);
  });
});

describe('shorts y faldas con camisetas o conjuntos (D-47)', () => {
  it('no tienen mínimo propio, tampoco en otra tela', () => {
    expect(incumplimientos([...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(5, 'SHORTS', PUMA)])).toEqual([]);
    expect(incumplimientos([...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(5, 'SHORTS', MICROFIBRA)])).toEqual([]);
  });

  it('las faldas se comportan igual que los shorts', () => {
    const lista = [...prendas(6, 'CAMISETA_SUELTA', PUMA), ...prendas(3, 'SHORTS', PUMA), ...prendas(3, 'FALDAS', PUMA)];
    expect(incumplimientos(lista)).toEqual([]);
  });

  it('con camisetas, un short sin tela definida se avisa como cualquier prenda', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', PUMA), ...prendas(2, 'SHORTS', null)];
    expect(incumplimientos(lista)).toEqual(['Hay 2 prendas sin tela definida; elija la tela del pedido o la del diseño.']);
  });

  it('sin camisetas ni conjuntos, 12 shorts no bastan y no piden tela', () => {
    expect(incumplimientos(prendas(12, 'SHORTS', null))).toHaveLength(1);
    expect(incumplimientos(prendas(20, 'SHORTS', null))).toEqual([]);
  });

  it('las medias no suman en la tela y siguen sin pedirla', () => {
    const lista = [...prendas(8, 'CAMISETA_SUELTA', PUMA), ...prendas(4, 'MEDIAS', null)];
    expect(incumplimientos(lista)).toEqual([]);
    expect(incumplimientos(prendas(4, 'MEDIAS', null))).toEqual([MENSAJE_MINIMO]);
  });
});

describe('las prendas de regalo (acuerdo de pedido)', () => {
  it('los mínimos ya no validan el regalo: eso lo hacen las reglas de los regalos acordados', () => {
    const lista = [...prendas(12, 'CAMISETA_SUELTA', MICROFIBRA), ...prendas(3, 'CAMISETA_SUELTA', MICROFIBRA, { obsequio: true })];

    expect(evaluarMinimos(lista)).toEqual({ incumplimientos: [] });
  });

  it('una prenda de regalo no cuenta como producto de venta', () => {
    const lista = prendas(5, 'CAMISETA_SUELTA', MICROFIBRA, { obsequio: true });

    expect(incumplimientos(lista)).toEqual([MENSAJE_MINIMO]);
  });
});
