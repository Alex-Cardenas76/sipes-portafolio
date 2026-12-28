import { BaseTarifa, Prisma, TipoTarifa } from '@prisma/client';
import { calcularItemsAutomaticos, DisenoSnapshot, ListaSnapshot, PrendaSnapshot, TarifaVigente } from './calculo-proforma';
import { acuerdosDeRegalo, textoMetros } from './regalo-proforma';

const Decimal = Prisma.Decimal;

function tarifa(id: string, tipo: TipoTarifa, concepto: string, valor: number, base: BaseTarifa = BaseTarifa.PRENDA): TarifaVigente {
  return { id, tipo, concepto, valor: new Decimal(valor), base };
}

function prenda(talla: string, extra: Partial<PrendaSnapshot> = {}): PrendaSnapshot {
  return { tipoPrenda: 'VENTA', esArquero: false, talla: { codigo: talla, etiqueta: talla }, diseno: { id: 'dis_1' }, excepciones: [], ...extra };
}

const prendas = (cantidad: number, talla = 'M', extra: Partial<PrendaSnapshot> = {}) => Array.from({ length: cantidad }, () => prenda(talla, extra));

function lista(
  grupos: Array<{ codigo: string; nombre: string; prendas: PrendaSnapshot[] }>,
  extra: Partial<ListaSnapshot> = {},
): ListaSnapshot {
  return {
    grupos: grupos.map((grupo) => ({
      producto: { codigo: grupo.codigo, nombre: grupo.nombre },
      participantes: grupo.prendas.map((p) => ({ prendas: [p] })),
    })),
    ...extra,
  };
}

const sinDiseno: DisenoSnapshot = { disenos: [{ id: 'dis_1', configuracion: [] }] };
const camisetas = new Map([
  ['CAMISETA', 1],
  ['MANGA_SOL', 0],
]);

const tarifas = [
  tarifa('t_camiseta', TipoTarifa.PRODUCTO, 'CAMISETA', 30),
  tarifa('t_manga', TipoTarifa.PRODUCTO, 'MANGA_SOL', 10),
  tarifa('t_xl', TipoTarifa.TALLA, 'XL', 3),
  tarifa('t_xxxl', TipoTarifa.TALLA, 'XXXL', 10),
  tarifa('t_puma', TipoTarifa.TELA, 'PUMA', 5, BaseTarifa.CAMISETA),
  tarifa('t_obsequio', TipoTarifa.ADICIONAL, 'OBSEQUIO', 0),
  tarifa('t_banderola', TipoTarifa.ADICIONAL, 'BANDEROLA', 20),
  tarifa('t_cinta', TipoTarifa.ADICIONAL, 'CINTA_CAPITAN', 45),
];

const camisetaGrupo = (cantidad: number, regalos: PrendaSnapshot[] = []) => [
  { codigo: 'CAMISETA', nombre: 'Camiseta sola', prendas: [...prendas(cantidad), ...regalos] },
];

describe('medidas del regalo', () => {
  it('escribe las medidas en metros', () => {
    expect([textoMetros(180), textoMetros(100), textoMetros(250)]).toEqual(['1.8 m', '1 m', '2.5 m']);
  });

  it('descarta los tipos de regalo desconocidos y las cantidades que no son positivas', () => {
    expect(acuerdosDeRegalo([{ tipo: 'CAMISETA', cantidad: 2 }, { tipo: 'LLAVERO', cantidad: 1 }, { tipo: 'BANDEROLA', cantidad: 0 }])).toEqual([
      { tipo: 'CAMISETA', cantidad: 2 },
    ]);
    expect(acuerdosDeRegalo(undefined)).toEqual([]);
  });
});

describe('regalos acordados del pedido (acuerdo de pedido)', () => {
  const regaloXl = prenda('XL', { tipoPrenda: 'OBSEQUIO' });
  const regaloM = prenda('M', { tipoPrenda: 'OBSEQUIO' });
  const acuerdo = (tipo: string, cantidad: number) => ({ tipo, cantidad });
  const descripciones = (resultado: { items: Array<{ descripcion: string }> }) => resultado.items.map((i) => i.descripcion);

  it('sin regalos acordados no agrega cinta ni banderola', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12)), sinDiseno, tarifas, camisetas);

    expect(descripciones(resultado)).toEqual(['Camiseta sola']);
    expect(resultado.advertencias).toEqual([]);
  });

  it('un cierre anterior a los regalos individuales, sin el campo regalos, no agrega regalos', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12), { pideRegalo: true } as never), sinDiseno, tarifas, camisetas);

    expect(descripciones(resultado)).toEqual(['Camiseta sola']);
  });

  it('con la cinta y la banderola acordadas las lista a precio de obsequio y la banderola mide 1.8 m x 1 m', () => {
    const regalos = [acuerdo('CAMISETA', 1), acuerdo('CINTA_CAPITAN', 1), acuerdo('BANDEROLA', 1)];
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12, [regaloM]), { regalos }), sinDiseno, tarifas, camisetas);

    expect(descripciones(resultado)).toEqual(['Camiseta sola', 'Obsequio', 'Cinta de capitán (regalo)', 'Banderola de regalo (1.8 m x 1 m)']);
    expect(resultado.items.filter((i) => i.tarifaId === 't_obsequio').map((i) => i.cantidad)).toEqual([1, 1, 1]);
    expect(resultado.advertencias).toEqual([]);
  });

  it('cada regalo es una elección individual: solo la cinta no trae banderola', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12), { regalos: [acuerdo('CINTA_CAPITAN', 1)] }), sinDiseno, tarifas, camisetas);

    expect(descripciones(resultado)).toEqual(['Camiseta sola', 'Cinta de capitán (regalo)']);
  });

  it('el mismo tipo se puede repetir: dos banderolas son una línea de cantidad 2', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(24), { regalos: [acuerdo('BANDEROLA', 2)] }), sinDiseno, tarifas, camisetas);

    expect(resultado.items.find((i) => i.descripcion.startsWith('Banderola de regalo'))).toMatchObject({ cantidad: 2, tarifaId: 't_obsequio' });
  });

  it('nunca cobra una banderola por centímetro: una de otro tamaño la agrega Recepción como adicional', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12), { regalos: [acuerdo('BANDEROLA', 1)] }), sinDiseno, tarifas, camisetas);

    expect(resultado.items.some((i) => i.tarifaId === 't_banderola')).toBe(false);
    expect(resultado.items.every((i) => i.precioUnitario === undefined)).toBe(true);
  });

  it('la camiseta de regalo paga el recargo de su talla en una línea aparte', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12, [regaloXl]), { regalos: [acuerdo('CAMISETA', 1)] }), sinDiseno, tarifas, camisetas);

    expect(resultado.items.find((i) => i.descripcion === 'Recargo XL camiseta de regalo')).toMatchObject({ tipo: 'RECARGO', cantidad: 1, tarifaId: 't_xl' });
  });

  it('con 24 camisetas y 2 de regalo cobra el recargo de cada una según su talla', () => {
    const regalos = [prenda('XL', { tipoPrenda: 'OBSEQUIO' }), prenda('XXXL', { tipoPrenda: 'OBSEQUIO' })];
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(24, regalos), { regalos: [acuerdo('CAMISETA', 2)] }), sinDiseno, tarifas, camisetas);

    const recargos = resultado.items.filter((i) => i.descripcion.endsWith('camiseta de regalo')).map((i) => [i.descripcion, i.cantidad]);
    expect(recargos).toEqual([['Recargo XL camiseta de regalo', 1], ['Recargo XXXL camiseta de regalo', 1]]);
  });

  it('avisa cuando se acordó una camiseta de regalo y la Lista no registra su prenda', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(24), { regalos: [acuerdo('CAMISETA', 2)] }), sinDiseno, tarifas, camisetas);

    expect(resultado.advertencias).toEqual(['Se acordaron 2 camisetas de regalo y la Lista registra 0; agregue las prendas de regalo.']);
  });

  it('el aviso habla en singular con una sola camiseta', () => {
    const resultado = calcularItemsAutomaticos(lista(camisetaGrupo(12), { regalos: [acuerdo('CAMISETA', 1)] }), sinDiseno, tarifas, camisetas);

    expect(resultado.advertencias).toEqual(['Se acordaron 1 camiseta de regalo y la Lista registra 0; agregue las prendas de regalo.']);
  });

  it('avisa cuando falta la tarifa de obsequio para la cinta y la banderola', () => {
    const sinTarifaObsequio = tarifas.filter((t) => t.concepto !== 'OBSEQUIO');
    const resultado = calcularItemsAutomaticos(
      lista(camisetaGrupo(12), { regalos: [acuerdo('CINTA_CAPITAN', 1), acuerdo('BANDEROLA', 1)] }),
      sinDiseno,
      sinTarifaObsequio,
      camisetas,
    );

    expect(resultado.advertencias).toEqual(
      expect.arrayContaining([
        'No hay tarifa ADICIONAL OBSEQUIO: la cinta de capitán de regalo no se listó.',
        'No hay tarifa ADICIONAL OBSEQUIO: la banderola de regalo no se listó.',
      ]),
    );
  });
});

describe('mangas para el sol (D-41)', () => {
  it('cobra S/10 el par con el recargo de talla y el recargo de tela por par', () => {
    const resultado = calcularItemsAutomaticos(
      lista(
        [{ codigo: 'MANGA_SOL', nombre: 'Manga para el sol (par)', prendas: [...prendas(24, 'M'), prenda('XL'), prenda('XXXL')] }],
        { telaPedido: { codigo: 'PUMA', etiqueta: 'Puma' } },
      ),
      sinDiseno,
      tarifas,
      camisetas,
    );

    expect(resultado.items.find((i) => i.descripcion === 'Manga para el sol (par)')).toMatchObject({ cantidad: 26, tarifaId: 't_manga' });
    expect(resultado.items.find((i) => i.descripcion === 'Recargo XL')).toMatchObject({ tarifaId: 't_xl' });
    expect(resultado.items.find((i) => i.descripcion === 'Recargo XXXL')).toMatchObject({ tarifaId: 't_xxxl' });
    expect(resultado.items.find((i) => i.descripcion === 'Tela Puma')).toMatchObject({ cantidad: 26, tarifaId: 't_puma' });
  });
});
