import { OrigenItemCosto, Prisma, TipoItemCosto } from '@prisma/client';
import { ItemCostoNuevo, subtotalDeItem } from './costos-calculo';
import { ItemAnterior, trasladarAjustes } from './costos-traslado';

const Decimal = Prisma.Decimal;
const MODIFICADO_EN = new Date('2026-11-01T10:00:00Z');

function calculado(clave: string, cantidad: number, precio: number, tipo: TipoItemCosto = TipoItemCosto.PRODUCTO): ItemCostoNuevo {
  const precioUnitario = new Decimal(precio);
  return {
    origen: OrigenItemCosto.SISTEMA,
    tipo,
    claveConcepto: clave,
    descripcion: clave,
    cantidad,
    precioCalculado: precioUnitario,
    precioUnitario,
    subtotal: subtotalDeItem(tipo, cantidad, precioUnitario),
    tarifaId: null,
    valorTarifaCongelado: null,
    desglose: undefined,
    orden: 0,
    pendienteRevision: false,
    precioAnterior: null,
    motivo: null,
    modificadoPorId: null,
    modificadoEn: null,
  };
}

function anteriorSistema(clave: string, calculadoAntes: number, acordado: number, cantidad = 10): ItemAnterior {
  return {
    ...calculado(clave, cantidad, calculadoAntes),
    precioUnitario: new Decimal(acordado),
    motivo: acordado === calculadoAntes ? null : 'Precio por volumen',
    modificadoPorId: acordado === calculadoAntes ? null : 'usr_rec',
    modificadoEn: acordado === calculadoAntes ? null : MODIFICADO_EN,
  };
}

function anteriorAjuste(tipo: TipoItemCosto, precio: number, cantidad = 1): ItemAnterior {
  return {
    origen: OrigenItemCosto.AJUSTE,
    tipo,
    claveConcepto: `AJUSTE|${tipo}`,
    descripcion: `Ajuste ${tipo}`,
    cantidad,
    precioCalculado: null,
    precioUnitario: new Decimal(precio),
    tarifaId: null,
    valorTarifaCongelado: null,
    desglose: undefined,
    motivo: 'Acordado',
    modificadoPorId: 'usr_rec',
    modificadoEn: MODIFICADO_EN,
  };
}

describe('trasladarAjustes', () => {
  it('sin ajustes anteriores deja los conceptos calculados tal cual', () => {
    const resultado = trasladarAjustes([calculado('camiseta', 10, 45)], [anteriorSistema('camiseta', 45, 45)]);

    expect(resultado).toHaveLength(1);
    expect(resultado[0].pendienteRevision).toBe(false);
    expect(resultado[0].precioUnitario.toString()).toBe('45');
  });

  it('conserva un ajuste a mano como pendiente de revisión, con su motivo y autor', () => {
    const resultado = trasladarAjustes([calculado('camiseta', 10, 45)], [anteriorAjuste(TipoItemCosto.ADICIONAL, 80)]);

    const ajuste = resultado[1];
    expect(ajuste).toMatchObject({ origen: 'AJUSTE', pendienteRevision: true, motivo: 'Acordado', modificadoPorId: 'usr_rec', claveConcepto: 'AJUSTE|ADICIONAL' });
    expect(ajuste.subtotal.toString()).toBe('80');
    expect(ajuste.orden).toBe(1);
  });

  it('un descuento conservado sigue restando', () => {
    const resultado = trasladarAjustes([calculado('camiseta', 10, 45)], [anteriorAjuste(TipoItemCosto.DESCUENTO, 50, 2)]);

    expect(resultado[1].subtotal.toString()).toBe('-100');
  });

  it('mantiene el precio acordado de un concepto que sigue existiendo y muestra el anterior', () => {
    const resultado = trasladarAjustes([calculado('camiseta', 12, 50)], [anteriorSistema('camiseta', 45, 40)]);

    const item = resultado[0];
    expect(item.origen).toBe(OrigenItemCosto.SISTEMA);
    expect(item.precioCalculado?.toString()).toBe('50');
    expect(item.precioUnitario.toString()).toBe('40');
    expect(item.precioAnterior?.toString()).toBe('40');
    expect(item.pendienteRevision).toBe(true);
    expect(item.motivo).toBe('Precio por volumen');
    expect(item.modificadoPorId).toBe('usr_rec');
  });

  it('recalcula el importe del precio acordado con la nueva cantidad', () => {
    const resultado = trasladarAjustes([calculado('camiseta', 12, 50)], [anteriorSistema('camiseta', 45, 40, 10)]);

    expect(resultado[0].cantidad).toBe(12);
    expect(resultado[0].subtotal.toString()).toBe('480');
  });

  it('si el precio acordado coincide con el nuevo calculado ya no hay nada que revisar', () => {
    const resultado = trasladarAjustes([calculado('camiseta', 10, 40)], [anteriorSistema('camiseta', 45, 40)]);

    expect(resultado[0].pendienteRevision).toBe(false);
    expect(resultado[0].precioAnterior).toBeNull();
  });

  it('un precio acordado sobre un concepto que ya no existe pasa como ajuste aparte, sin aplicarse a otro', () => {
    const resultado = trasladarAjustes([calculado('short', 10, 20)], [anteriorSistema('camiseta', 45, 40)]);

    expect(resultado[0].precioUnitario.toString()).toBe('20');
    expect(resultado[0].pendienteRevision).toBe(false);
    const huerfano = resultado[1];
    expect(huerfano).toMatchObject({ origen: 'AJUSTE', pendienteRevision: true, precioCalculado: null });
    expect(huerfano.descripcion).toBe('camiseta (el concepto ya no existe en el pedido)');
    expect(huerfano.precioUnitario.toString()).toBe('40');
  });

  it('no altera la lista de conceptos calculados que recibe', () => {
    const calculados = [calculado('camiseta', 12, 50)];

    trasladarAjustes(calculados, [anteriorSistema('camiseta', 45, 40)]);

    expect(calculados[0].precioUnitario.toString()).toBe('50');
    expect(calculados[0].pendienteRevision).toBe(false);
  });

  it('numera el orden de los ajustes a continuación de los conceptos calculados', () => {
    const resultado = trasladarAjustes(
      [{ ...calculado('camiseta', 10, 45), orden: 0 }, { ...calculado('short', 10, 20), orden: 1 }],
      [anteriorAjuste(TipoItemCosto.ADICIONAL, 10), anteriorAjuste(TipoItemCosto.OTRO, 5)],
    );

    expect(resultado.map((item) => item.orden)).toEqual([0, 1, 2, 3]);
  });
});
