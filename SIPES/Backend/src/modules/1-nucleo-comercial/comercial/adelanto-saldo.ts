import { Prisma } from '@prisma/client';

const Decimal = Prisma.Decimal;
const CERO = new Decimal(0);

export interface PosicionDePago {
  total: Prisma.Decimal;
  adelantoRequerido: Prisma.Decimal;
  pagado: Prisma.Decimal;
  /** Lo que falta para completar el adelanto requerido; nunca negativo. */
  adelantoPendiente: Prisma.Decimal;
  adelantoCompleto: boolean;
  /** Lo que falta para cubrir el total. Lo pagado por encima del adelanto ya está descontado: cuenta a favor del saldo. */
  saldo: Prisma.Decimal;
  /** Lo pagado por encima del total del pedido, por ejemplo cuando el total bajó tras una nueva confirmación. */
  excedente: Prisma.Decimal;
}

function noNegativo(valor: Prisma.Decimal) {
  return Decimal.max(valor, CERO);
}

/**
 * Relaciona lo pagado con el total y el adelanto vigentes. Los pagos de confirmaciones anteriores cuentan completos:
 * si el total sube, falta la diferencia hasta el nuevo adelanto; si baja, se conserva lo pagado y se compara con el nuevo
 * adelanto. Un pago mayor que el total no se devuelve: se informa como excedente y Administración lo resuelve.
 */
export function posicionDePago(total: Prisma.Decimal, adelantoRequerido: Prisma.Decimal, pagado: Prisma.Decimal): PosicionDePago {
  return {
    total,
    adelantoRequerido,
    pagado,
    adelantoPendiente: noNegativo(adelantoRequerido.sub(pagado)),
    adelantoCompleto: pagado.gte(adelantoRequerido),
    saldo: noNegativo(total.sub(pagado)),
    excedente: noNegativo(pagado.sub(total)),
  };
}
