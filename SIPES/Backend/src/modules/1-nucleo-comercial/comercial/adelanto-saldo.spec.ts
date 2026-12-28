import { Prisma } from '@prisma/client';
import { posicionDePago } from './adelanto-saldo';

const Decimal = Prisma.Decimal;

function posicion(total: number, adelanto: number, pagado: number) {
  const resultado = posicionDePago(new Decimal(total), new Decimal(adelanto), new Decimal(pagado));
  return {
    adelantoPendiente: resultado.adelantoPendiente.toString(),
    adelantoCompleto: resultado.adelantoCompleto,
    saldo: resultado.saldo.toString(),
    excedente: resultado.excedente.toString(),
  };
}

describe('posicionDePago (acuerdo de pedido: adelanto y saldo)', () => {
  it('sin pagos falta todo el adelanto y todo el total', () => {
    expect(posicion(1000, 500, 0)).toEqual({ adelantoPendiente: '500', adelantoCompleto: false, saldo: '1000', excedente: '0' });
  });

  it('con el adelanto exacto está completo y queda el resto como saldo', () => {
    expect(posicion(1000, 500, 500)).toEqual({ adelantoPendiente: '0', adelantoCompleto: true, saldo: '500', excedente: '0' });
  });

  it('ejemplo del acuerdo: el total sube de 1000 a 1200 con 500 pagados, faltan 100 del adelanto de 600', () => {
    expect(posicion(1200, 600, 500)).toEqual({ adelantoPendiente: '100', adelantoCompleto: false, saldo: '700', excedente: '0' });
  });

  it('ejemplo del acuerdo: el total baja de 1000 a 900 con 500 pagados, el adelanto de 450 está cubierto y el saldo es 400', () => {
    expect(posicion(900, 450, 500)).toEqual({ adelantoPendiente: '0', adelantoCompleto: true, saldo: '400', excedente: '0' });
  });

  it('lo pagado por encima del adelanto cuenta a favor del saldo', () => {
    expect(posicion(1000, 500, 800).saldo).toBe('200');
  });

  it('un pedido pagado por completo no tiene saldo ni excedente', () => {
    expect(posicion(900, 450, 900)).toEqual({ adelantoPendiente: '0', adelantoCompleto: true, saldo: '0', excedente: '0' });
  });

  it('si lo pagado supera el nuevo total informa la diferencia como excedente y no deja saldo negativo', () => {
    expect(posicion(400, 200, 500)).toEqual({ adelantoPendiente: '0', adelantoCompleto: true, saldo: '0', excedente: '100' });
  });

  it('conserva los importes de entrada', () => {
    const resultado = posicionDePago(new Decimal('1355'), new Decimal('677.5'), new Decimal('100.25'));

    expect([resultado.total.toString(), resultado.adelantoRequerido.toString(), resultado.pagado.toString()]).toEqual(['1355', '677.5', '100.25']);
    expect(resultado.adelantoPendiente.toString()).toBe('577.25');
  });
});
