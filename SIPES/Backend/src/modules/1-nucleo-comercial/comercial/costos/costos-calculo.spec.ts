import { BaseTarifa, OrigenItemCosto, Prisma, TipoItemCosto, TipoItemProforma, TipoTarifa } from '@prisma/client';
import { ItemAutomatico, TarifaVigente } from '../calculo-proforma';
import { itemsDesdeCalculo, subtotalDeItem, totalesDe } from './costos-calculo';

const Decimal = Prisma.Decimal;

const tarifa: TarifaVigente = {
  id: 'tar_1',
  tipo: TipoTarifa.PRODUCTO,
  concepto: 'Camiseta',
  valor: new Decimal('45.50'),
  base: BaseTarifa.PRENDA,
};

describe('subtotalDeItem', () => {
  it('suma el importe de un concepto normal', () => {
    expect(subtotalDeItem(TipoItemCosto.ADICIONAL, 3, new Decimal('10.10')).toString()).toBe('30.3');
  });

  it('resta el importe de un descuento', () => {
    expect(subtotalDeItem(TipoItemCosto.DESCUENTO, 2, new Decimal('25')).toString()).toBe('-50');
  });

  it('redondea a dos decimales hacia arriba en la mitad', () => {
    expect(subtotalDeItem(TipoItemCosto.PRODUCTO, 1, new Decimal('0.005')).toString()).toBe('0.01');
  });
});

describe('totalesDe', () => {
  it('suma los importes y calcula el adelanto sobre el total', () => {
    const { subtotal, montoAdelantoRequerido } = totalesDe([new Decimal('1000'), new Decimal('-100')], new Decimal(50));
    expect(subtotal.toString()).toBe('900');
    expect(montoAdelantoRequerido.toString()).toBe('450');
  });

  it('con una lista vacía el total es cero', () => {
    expect(totalesDe([], new Decimal(50)).subtotal.toString()).toBe('0');
  });
});

describe('itemsDesdeCalculo', () => {
  const calculados: ItemAutomatico[] = [
    { tipo: TipoItemProforma.PRODUCTO, descripcion: 'Camiseta', cantidad: 10, tarifaId: 'tar_1', desglose: [{ etiqueta: 'M', cantidad: 10 }] },
    { tipo: TipoItemProforma.ADICIONAL, descripcion: 'Banderola', cantidad: 1, precioUnitario: 80 },
  ];

  it('toma el precio de la tarifa y lo congela como valor de tarifa', () => {
    const [camiseta] = itemsDesdeCalculo(calculados, [tarifa]);
    expect(camiseta.origen).toBe(OrigenItemCosto.SISTEMA);
    expect(camiseta.precioUnitario.toString()).toBe('45.5');
    expect(camiseta.precioCalculado?.toString()).toBe('45.5');
    expect(camiseta.valorTarifaCongelado?.toString()).toBe('45.5');
    expect(camiseta.subtotal.toString()).toBe('455');
    expect(camiseta.desglose).toEqual([{ etiqueta: 'M', cantidad: 10 }]);
  });

  it('usa el precio indicado cuando el concepto no tiene tarifa', () => {
    const [, banderola] = itemsDesdeCalculo(calculados, [tarifa]);
    expect(banderola.tarifaId).toBeNull();
    expect(banderola.precioUnitario.toString()).toBe('80');
    expect(banderola.desglose).toBeUndefined();
  });

  it('numera el orden y deja la clave estable del concepto', () => {
    const items = itemsDesdeCalculo(calculados, [tarifa]);
    expect(items.map((item) => item.orden)).toEqual([0, 1]);
    expect(items[0].claveConcepto).toBe('PRODUCTO|tar_1|camiseta');
  });

  it('distingue con un sufijo los conceptos que repiten tipo, tarifa y descripción', () => {
    const repetidos: ItemAutomatico[] = [
      { tipo: TipoItemProforma.PRODUCTO, descripcion: 'Camiseta', cantidad: 1, tarifaId: 'tar_1' },
      { tipo: TipoItemProforma.PRODUCTO, descripcion: ' camiseta ', cantidad: 2, tarifaId: 'tar_1' },
    ];
    const claves = itemsDesdeCalculo(repetidos, [tarifa]).map((item) => item.claveConcepto);
    expect(claves).toEqual(['PRODUCTO|tar_1|camiseta', 'PRODUCTO|tar_1|camiseta#2']);
  });
});
