import { BadRequestException } from '@nestjs/common';
import { fechaLima } from './documento-proforma';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MEDIODIA_LIMA = 'T12:00:00-05:00';

/**
 * Fecha en que el cliente aceptó, según la informa Recepción. Una fecha sin hora vale el mediodía de Lima, salvo que sea
 * hoy, que vale el momento actual. No puede ser futura ni anterior al día en que se emitió la confirmación.
 */
export function resolverFechaAceptacion(valor: string, emitidaEn: Date | null, ahora: Date): Date {
  const esSoloFecha = SOLO_FECHA.test(valor);
  let fecha: Date;
  if (esSoloFecha && valor === fechaLima(ahora)) fecha = ahora;
  else fecha = new Date(esSoloFecha ? `${valor}${MEDIODIA_LIMA}` : valor);

  if (Number.isNaN(fecha.getTime())) throw new BadRequestException('La fecha de aceptación no es válida.');
  if (fecha.getTime() > ahora.getTime()) throw new BadRequestException('La fecha de aceptación no puede ser futura.');
  if (emitidaEn && fechaLima(fecha) < fechaLima(emitidaEn)) {
    throw new BadRequestException('La aceptación no puede ser anterior a la emisión de la confirmación.');
  }
  return fecha;
}
