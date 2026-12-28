import { cantidadesDePedido, contarPrendas } from './cantidades-prendas';

const prendas = (cantidad: number, tipoPrenda: string) => Array.from({ length: cantidad }, () => ({ tipoPrenda }));

describe('contarPrendas', () => {
  it('ejemplo del acuerdo: 13 camisetas de venta y 1 de regalo se preparan 14', () => {
    expect(contarPrendas([...prendas(13, 'VENTA'), ...prendas(1, 'OBSEQUIO')])).toEqual({ ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
  });

  it('separa las muestras y las incluye en lo que se prepara', () => {
    expect(contarPrendas([...prendas(10, 'VENTA'), ...prendas(2, 'OBSEQUIO'), ...prendas(3, 'MUESTRA')])).toEqual({
      ventas: 10,
      regalos: 2,
      muestras: 3,
      totalAPreparar: 15,
    });
  });

  it('sin prendas todo es cero', () => {
    expect(contarPrendas([])).toEqual({ ventas: 0, regalos: 0, muestras: 0, totalAPreparar: 0 });
  });
});

describe('cantidadesDePedido', () => {
  it('la cantidad contratada suma los grupos y no incluye los regalos', () => {
    const resultado = cantidadesDePedido([8, 5], [...prendas(13, 'VENTA'), ...prendas(1, 'OBSEQUIO')]);

    expect(resultado).toEqual({ contratadas: 13, ventas: 13, regalos: 1, muestras: 0, totalAPreparar: 14 });
  });

  it('una cinta o una banderola de regalo no son prendas y no cambian ninguna cantidad', () => {
    const sinRegaloDePrenda = cantidadesDePedido([12], prendas(12, 'VENTA'));

    expect(sinRegaloDePrenda).toEqual({ contratadas: 12, ventas: 12, regalos: 0, muestras: 0, totalAPreparar: 12 });
  });

  it('sin grupos la cantidad contratada es cero', () => {
    expect(cantidadesDePedido([], []).contratadas).toBe(0);
  });
});
