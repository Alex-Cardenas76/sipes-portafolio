import { BadRequestException } from '@nestjs/common';
import { BaseTarifa, Prisma, TipoTarifa } from '@prisma/client';
import { calcularItemsAutomaticos, DisenoSnapshot, ListaSnapshot, PrendaSnapshot, TarifaVigente } from './calculo-proforma';

const Decimal = Prisma.Decimal;

function tarifa(id: string, tipo: TipoTarifa, concepto: string, valor: number, base: BaseTarifa = BaseTarifa.PRENDA): TarifaVigente {
  return { id, tipo, concepto, valor: new Decimal(valor), base };
}

function prenda(talla: string, extra: Partial<PrendaSnapshot> = {}): PrendaSnapshot {
  return {
    tipoPrenda: 'VENTA',
    esArquero: false,
    talla: { codigo: talla, etiqueta: talla },
    diseno: { id: 'dis_1' },
    excepciones: [],
    ...extra,
  };
}

function lista(...grupos: Array<{ codigo: string; nombre: string; prendas: PrendaSnapshot[] }>): ListaSnapshot {
  return {
    grupos: grupos.map((grupo) => ({
      producto: { codigo: grupo.codigo, nombre: grupo.nombre },
      participantes: grupo.prendas.map((p) => ({ prendas: [p] })),
    })),
  };
}

const diseno = (...configuracion: Array<[string, string, string]>): DisenoSnapshot => ({
  disenos: [
    {
      id: 'dis_1',
      configuracion: configuracion.map(([atributoCodigo, valorCodigo, valorEtiqueta]) => ({ atributoCodigo, valorCodigo, valorEtiqueta })),
    },
  ],
});

const camisetas = new Map([
  ['KIT_COMPLETO', 1],
  ['SHORT', 0],
]);

describe('calcularItemsAutomaticos', () => {
  const tarifas = [
    tarifa('t_kit', TipoTarifa.PRODUCTO, 'KIT_COMPLETO', 45),
    tarifa('t_short', TipoTarifa.PRODUCTO, 'SHORT', 15),
    tarifa('t_xl', TipoTarifa.TALLA, 'XL', 3),
    tarifa('t_xxl', TipoTarifa.TALLA, 'XXL', 6),
    tarifa('t_marathon', TipoTarifa.TELA, 'MARATHON', 5, BaseTarifa.CAMISETA),
    tarifa('t_hexagonal', TipoTarifa.TELA, 'HEXAGONAL', 5, BaseTarifa.PRENDA),
    tarifa('t_camisero', TipoTarifa.CUELLO, 'CAMISERO', 10, BaseTarifa.CAMISETA),
    tarifa('t_bordado', TipoTarifa.ACABADO, 'BORDADO', 5),
    tarifa('t_gratis', TipoTarifa.TELA, 'DRY_FIT', 0),
  ];

  it('cotiza dos productos de un mismo grupo con sus propias tarifas', () => {
    const pedido = lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [
      prenda('M'),
      prenda('M', { producto: { codigo: 'SHORT', nombre: 'Short' } }),
    ] });
    const resultado = calcularItemsAutomaticos(pedido, diseno(), tarifas, camisetas);
    expect(resultado.items.filter(({ tipo }) => tipo === 'PRODUCTO')).toEqual(expect.arrayContaining([
      expect.objectContaining({ cantidad: 1, tarifaId: 't_kit' }),
      expect.objectContaining({ cantidad: 1, tarifaId: 't_short' }),
    ]));
  });

  it('cobra el producto de cada grupo y los recargos de talla, tela y cuello', () => {
    const resultado = calcularItemsAutomaticos(
      lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('M'), prenda('M'), prenda('XL'), prenda('XXL')] }),
      diseno(['TELA', 'MARATHON', 'Marathon'], ['CUELLO', 'CAMISERO', 'Camisero']),
      tarifas,
      camisetas,
    );

    expect(resultado.items).toEqual([
      {
        tipo: 'PRODUCTO',
        descripcion: 'Kit completo',
        cantidad: 4,
        tarifaId: 't_kit',
        desglose: [{ etiqueta: 'M', cantidad: 2 }, { etiqueta: 'XL', cantidad: 1 }, { etiqueta: 'XXL', cantidad: 1 }],
      },
      { tipo: 'RECARGO', descripcion: 'Tela Marathon', cantidad: 4, tarifaId: 't_marathon' },
      { tipo: 'RECARGO', descripcion: 'Cuello Camisero', cantidad: 4, tarifaId: 't_camisero' },
      { tipo: 'RECARGO', descripcion: 'Recargo XL', cantidad: 1, tarifaId: 't_xl' },
      { tipo: 'RECARGO', descripcion: 'Recargo XXL', cantidad: 1, tarifaId: 't_xxl' },
    ]);
    expect(resultado.advertencias).toEqual([]);
  });

  it('una tarifa con base CAMISETA no cobra a un producto sin camisetas, y con base PRENDA sí', () => {
    const grupoShort = { codigo: 'SHORT', nombre: 'Short', prendas: [prenda('M'), prenda('M')] };
    const conMarathon = calcularItemsAutomaticos(lista(grupoShort), diseno(['TELA', 'MARATHON', 'Marathon']), tarifas, camisetas);
    expect(conMarathon.items.map((item) => item.descripcion)).toEqual(['Short']);

    const conHexagonal = calcularItemsAutomaticos(lista(grupoShort), diseno(['TELA', 'HEXAGONAL', 'Hexagonal']), tarifas, camisetas);
    expect(conHexagonal.items).toContainEqual({ tipo: 'RECARGO', descripcion: 'Tela Hexagonal', cantidad: 2, tarifaId: 't_hexagonal' });
  });

  it('una excepción de la prenda manda sobre la configuración del diseño', () => {
    const conExcepcion = prenda('M', { excepciones: [{ atributoCodigo: 'TELA', valorCodigo: 'HEXAGONAL', valorEtiqueta: 'Hexagonal' }] });
    const resultado = calcularItemsAutomaticos(
      lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('M'), conExcepcion] }),
      diseno(['TELA', 'MARATHON', 'Marathon']),
      tarifas,
      camisetas,
    );

    const telas = resultado.items.filter((item) => item.descripcion.startsWith('Tela '));
    expect(telas).toEqual([
      { tipo: 'RECARGO', descripcion: 'Tela Hexagonal', cantidad: 1, tarifaId: 't_hexagonal' },
      { tipo: 'RECARGO', descripcion: 'Tela Marathon', cantidad: 1, tarifaId: 't_marathon' },
    ]);
  });

  it('suma varios grupos del mismo producto en un solo ítem y no cobra tarifas en cero', () => {
    const resultado = calcularItemsAutomaticos(
      lista(
        { codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('M')] },
        { codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('L'), prenda('L')] },
      ),
      diseno(['TELA', 'DRY_FIT', 'Dry Fit']),
      tarifas,
      camisetas,
    );

    expect(resultado.items).toEqual([
      { tipo: 'PRODUCTO', descripcion: 'Kit completo', cantidad: 3, tarifaId: 't_kit', desglose: [{ etiqueta: 'M', cantidad: 1 }, { etiqueta: 'L', cantidad: 2 }] },
    ]);
  });

  it('sin tarifa de recargo no hay recargo, pero sin tarifa de producto se rechaza', () => {
    const sinRecargos = calcularItemsAutomaticos(
      lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('XXXL')] }),
      diseno(['TELA', 'PUMA', 'Puma']),
      tarifas,
      camisetas,
    );
    expect(sinRecargos.items.map((item) => item.descripcion)).toEqual(['Kit completo']);

    const faldaSinTarifa = () =>
      calcularItemsAutomaticos(lista({ codigo: 'FALDA', nombre: 'Falda', prendas: [prenda('8')] }), diseno(), tarifas, camisetas);
    expect(faldaSinTarifa).toThrow(BadRequestException);
    expect(faldaSinTarifa).toThrow(/FALDA/);
  });

  describe('arquero, obsequios y muestras con tarifa (D-33)', () => {
    const conTarifas = [
      ...tarifas,
      tarifa('t_arq_kit', TipoTarifa.ADICIONAL, 'ARQUERO_KIT_COMPLETO', 15),
      tarifa('t_obsequio', TipoTarifa.ADICIONAL, 'OBSEQUIO', 0),
      tarifa('t_muestra', TipoTarifa.ADICIONAL, 'MUESTRA', 0),
    ];

    it('cobra el recargo de arquero una vez por prenda de arquero y lo suma al producto base', () => {
      const resultado = calcularItemsAutomaticos(
        lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('M'), prenda('M', { esArquero: true }), prenda('L', { esArquero: true })] }),
        diseno(),
        conTarifas,
        camisetas,
      );

      expect(resultado.items).toEqual([
        { tipo: 'PRODUCTO', descripcion: 'Kit completo', cantidad: 3, tarifaId: 't_kit', desglose: [{ etiqueta: 'M', cantidad: 2 }, { etiqueta: 'L', cantidad: 1 }] },
        { tipo: 'RECARGO', descripcion: 'Recargo arquero Kit completo', cantidad: 2, tarifaId: 't_arq_kit' },
      ]);
      expect(resultado.advertencias).toEqual([]);
    });

    it('un arquero de manga corta no paga el recargo, por la configuración del diseño o por excepción de la prenda', () => {
      const mangaCorta = { atributoCodigo: 'MANGA', valorCodigo: 'CORTA', valorEtiqueta: 'Corta' };
      const mangaLarga = { atributoCodigo: 'MANGA', valorCodigo: 'LARGA', valorEtiqueta: 'Larga' };
      const resultado = calcularItemsAutomaticos(
        lista({
          codigo: 'KIT_COMPLETO',
          nombre: 'Kit completo',
          prendas: [
            prenda('M', { esArquero: true, diseno: { id: 'dis_corta' } }),
            prenda('M', { esArquero: true, diseno: { id: 'dis_larga' } }),
            prenda('M', { esArquero: true, diseno: { id: 'dis_larga' }, excepciones: [mangaCorta] }),
            prenda('M', { esArquero: true, diseno: { id: 'dis_sin_manga' } }),
          ],
        }),
        {
          disenos: [
            { id: 'dis_corta', configuracion: [mangaCorta] },
            { id: 'dis_larga', configuracion: [mangaLarga] },
            { id: 'dis_sin_manga', configuracion: [] },
          ],
        },
        conTarifas,
        camisetas,
      );

      expect(resultado.items.find((i) => i.descripcion === 'Recargo arquero Kit completo')).toMatchObject({ cantidad: 2 });
      expect(resultado.items.find((i) => i.tipo === 'PRODUCTO')).toMatchObject({ cantidad: 4 });
    });

    it('un arquero de un producto sin tarifa de recargo se cobra al precio base y avisa por producto', () => {
      const resultado = calcularItemsAutomaticos(
        lista({ codigo: 'SHORT', nombre: 'Short', prendas: [prenda('M', { esArquero: true })] }),
        diseno(),
        conTarifas,
        camisetas,
      );

      expect(resultado.items).toEqual([
        { tipo: 'PRODUCTO', descripcion: 'Short', cantidad: 1, tarifaId: 't_short', desglose: [{ etiqueta: 'M', cantidad: 1 }] },
      ]);
      expect(resultado.advertencias).toEqual([
        '1 prenda(s) de arquero de SHORT se cobraron al precio del producto base: no hay tarifa ADICIONAL ARQUERO_SHORT; revise si lleva un precio propio.',
      ]);
    });

    it('lista los obsequios y las muestras como líneas con su tarifa (a 0) y sin advertencia', () => {
      const resultado = calcularItemsAutomaticos(
        lista({
          codigo: 'KIT_COMPLETO',
          nombre: 'Kit completo',
          prendas: [prenda('M'), prenda('M', { tipoPrenda: 'OBSEQUIO' }), prenda('M', { tipoPrenda: 'OBSEQUIO' }), prenda('M', { tipoPrenda: 'MUESTRA' })],
        }),
        diseno(),
        conTarifas,
        camisetas,
      );

      expect(resultado.items).toEqual([
        { tipo: 'PRODUCTO', descripcion: 'Kit completo', cantidad: 1, tarifaId: 't_kit', desglose: [{ etiqueta: 'M', cantidad: 1 }] },
        { tipo: 'ADICIONAL', descripcion: 'Muestra', cantidad: 1, tarifaId: 't_muestra' },
        { tipo: 'ADICIONAL', descripcion: 'Obsequio', cantidad: 2, tarifaId: 't_obsequio' },
      ]);
      expect(resultado.advertencias).toEqual([]);
    });

    it('una Lista con solo obsequios sigue sin generar proforma', () => {
      const soloObsequios = () =>
        calcularItemsAutomaticos(
          lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('M', { tipoPrenda: 'OBSEQUIO' })] }),
          diseno(),
          conTarifas,
          camisetas,
        );
      expect(soloObsequios).toThrow(/prendas de venta/);
    });
  });

  it('sin tarifa de obsequio o muestra no se cobran y se reportan, igual que los arqueros sin recargo; el acabado sí se cobra', () => {
    const resultado = calcularItemsAutomaticos(
      lista({
        codigo: 'KIT_COMPLETO',
        nombre: 'Kit completo',
        prendas: [
          prenda('M'),
          prenda('M', { tipoPrenda: 'OBSEQUIO' }),
          prenda('M', { tipoPrenda: 'MUESTRA' }),
          prenda('L', { esArquero: true }),
        ],
      }),
      diseno(['ACABADO', 'BORDADO', 'Bordado']),
      tarifas,
      camisetas,
    );

    expect(resultado.items).toEqual([
      { tipo: 'PRODUCTO', descripcion: 'Kit completo', cantidad: 2, tarifaId: 't_kit', desglose: [{ etiqueta: 'M', cantidad: 1 }, { etiqueta: 'L', cantidad: 1 }] },
      { tipo: 'ADICIONAL', descripcion: 'Bordado', cantidad: 2, tarifaId: 't_bordado' },
    ]);
    expect(resultado.advertencias).toEqual([
      '1 prenda(s) de tipo MUESTRA no se cobraron: defina su tratamiento comercial a mano.',
      '1 prenda(s) de tipo OBSEQUIO no se cobraron: defina su tratamiento comercial a mano.',
      '1 prenda(s) de arquero de KIT_COMPLETO se cobraron al precio del producto base: no hay tarifa ADICIONAL ARQUERO_KIT_COMPLETO; revise si lleva un precio propio.',
    ]);
  });

  describe('estructura de las proformas emitidas', () => {
    const tarifasEmitidas = [
      tarifa('t_camiseta', TipoTarifa.PRODUCTO, 'CAMISETA', 25),
      tarifa('t_kit', TipoTarifa.PRODUCTO, 'KIT_COMPLETO', 45),
      tarifa('t_xl', TipoTarifa.TALLA, 'XL', 3),
      tarifa('t_xxl', TipoTarifa.TALLA, 'XXL', 6),
      tarifa('t_puma', TipoTarifa.TELA, 'PUMA', 5, BaseTarifa.CAMISETA),
      tarifa('t_bordado', TipoTarifa.ACABADO, 'BORDADO', 5),
      tarifa('t_termosellado', TipoTarifa.ACABADO, 'TERMOSELLADO', 5),
    ];
    const camisetasEmitidas = new Map([
      ['CAMISETA', 1],
      ['KIT_COMPLETO', 1],
    ]);
    const veces = (talla: string, cantidad: number) => Array.from({ length: cantidad }, () => prenda(talla));

    it('N°5: camisetas con su desglose de tallas, tela, bordado y recargos por talla en ese orden', () => {
      const resultado = calcularItemsAutomaticos(
        lista({ codigo: 'CAMISETA', nombre: 'Camisetas', prendas: [...veces('XXL', 4), ...veces('S', 1), ...veces('XL', 7), ...veces('L', 6)] }),
        diseno(['TELA', 'PUMA', 'Puma'], ['ACABADO', 'BORDADO', 'Bordado']),
        tarifasEmitidas,
        camisetasEmitidas,
      );

      expect(resultado.items).toEqual([
        {
          tipo: 'PRODUCTO',
          descripcion: 'Camisetas',
          cantidad: 18,
          tarifaId: 't_camiseta',
          desglose: [{ etiqueta: 'S', cantidad: 1 }, { etiqueta: 'L', cantidad: 6 }, { etiqueta: 'XL', cantidad: 7 }, { etiqueta: 'XXL', cantidad: 4 }],
        },
        { tipo: 'RECARGO', descripcion: 'Tela Puma', cantidad: 18, tarifaId: 't_puma' },
        { tipo: 'ADICIONAL', descripcion: 'Bordado', cantidad: 18, tarifaId: 't_bordado' },
        { tipo: 'RECARGO', descripcion: 'Recargo XL', cantidad: 7, tarifaId: 't_xl' },
        { tipo: 'RECARGO', descripcion: 'Recargo XXL', cantidad: 4, tarifaId: 't_xxl' },
      ]);
      expect(resultado.advertencias).toEqual([]);
    });

    it('N°6: el recargo de talla indica cuántas prendas de cada producto lo llevan y las tallas numéricas van primero', () => {
      const resultado = calcularItemsAutomaticos(
        lista(
          { codigo: 'KIT_COMPLETO', nombre: 'Conjuntos', prendas: [...veces('XL', 6), ...veces('M', 4)] },
          { codigo: 'CAMISETA', nombre: 'Camisetas', prendas: [prenda('XL'), prenda('S'), prenda('8')] },
        ),
        diseno(),
        tarifasEmitidas,
        camisetasEmitidas,
      );

      expect(resultado.items).toEqual([
        { tipo: 'PRODUCTO', descripcion: 'Conjuntos', cantidad: 10, tarifaId: 't_kit', desglose: [{ etiqueta: 'M', cantidad: 4 }, { etiqueta: 'XL', cantidad: 6 }] },
        { tipo: 'PRODUCTO', descripcion: 'Camisetas', cantidad: 3, tarifaId: 't_camiseta', desglose: [{ etiqueta: '8', cantidad: 1 }, { etiqueta: 'S', cantidad: 1 }, { etiqueta: 'XL', cantidad: 1 }] },
        {
          tipo: 'RECARGO',
          descripcion: 'Recargo XL',
          cantidad: 7,
          tarifaId: 't_xl',
          desglose: [{ etiqueta: 'Conjuntos', cantidad: 6 }, { etiqueta: 'Camisetas', cantidad: 1 }],
        },
      ]);
    });
  });

  it('una Lista sin prendas de venta no genera proforma', () => {
    const soloObsequios = () =>
      calcularItemsAutomaticos(
        lista({ codigo: 'KIT_COMPLETO', nombre: 'Kit completo', prendas: [prenda('M', { tipoPrenda: 'OBSEQUIO' })] }),
        diseno(),
        tarifas,
        camisetas,
      );
    expect(soloObsequios).toThrow(/prendas de venta/);
  });
});
