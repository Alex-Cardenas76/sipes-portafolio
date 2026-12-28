import { Prisma } from '@prisma/client';
import { itemsDeDocumento, ItemDeCostos } from './items-desde-costos';

const Decimal = Prisma.Decimal;

function item(sobrescribir: Partial<ItemDeCostos>): ItemDeCostos {
  return {
    tipo: 'PRODUCTO',
    descripcion: 'Camiseta',
    cantidad: 10,
    precioUnitario: new Decimal(45),
    subtotal: new Decimal(450),
    tarifaId: 'tar_1',
    valorTarifaCongelado: new Decimal(45),
    desglose: null,
    orden: 0,
    ...sobrescribir,
  };
}

describe('itemsDeDocumento', () => {
  it('copia cada concepto con su descripción, cantidad, precio e importe', () => {
    const [copia] = itemsDeDocumento([item({})]);

    expect(copia).toMatchObject({ tipo: 'PRODUCTO', descripcionCongelada: 'Camiseta', cantidad: 10, tarifaId: 'tar_1', orden: 0 });
    expect(copia.precioUnitario?.toString()).toBe('45');
    expect(copia.subtotal?.toString()).toBe('450');
  });

  it('conserva un descuento con su importe negativo', () => {
    const [copia] = itemsDeDocumento([item({ tipo: 'DESCUENTO', descripcion: 'Descuento autorizado', cantidad: 1, precioUnitario: new Decimal(50), subtotal: new Decimal(-50), tarifaId: null, valorTarifaCongelado: null })]);

    expect(copia.tipo).toBe('DESCUENTO');
    expect(copia.subtotal?.toString()).toBe('-50');
  });

  it('copia el desglose y deja sin desglose los conceptos que no lo tienen', () => {
    const copias = itemsDeDocumento([item({ desglose: [{ etiqueta: 'M', cantidad: 10 }], orden: 0 }), item({ descripcion: 'Short', orden: 1 })]);

    expect(copias[0].desglose).toEqual([{ etiqueta: 'M', cantidad: 10 }]);
    expect(copias[1].desglose).toBeUndefined();
  });

  it('ordena por el orden de los costos y vuelve a numerar desde cero', () => {
    const copias = itemsDeDocumento([item({ descripcion: 'B', orden: 5 }), item({ descripcion: 'A', orden: 2 })]);

    expect(copias.map((copia) => [copia.descripcionCongelada, copia.orden])).toEqual([['A', 0], ['B', 1]]);
  });

  it('no modifica la lista de costos que recibe', () => {
    const origen = [item({ descripcion: 'B', orden: 5 }), item({ descripcion: 'A', orden: 2 })];

    itemsDeDocumento(origen);

    expect(origen.map((original) => original.descripcion)).toEqual(['B', 'A']);
  });
});
