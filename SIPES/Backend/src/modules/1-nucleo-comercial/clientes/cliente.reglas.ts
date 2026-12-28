import { BadRequestException } from '@nestjs/common';
import { TipoCliente, TipoDocumento } from '@prisma/client';

export const DOCUMENTOS_PERMITIDOS: Record<TipoCliente, TipoDocumento[]> = {
  [TipoCliente.PARTICULAR]: [TipoDocumento.DNI],
  [TipoCliente.EMPRESA]: [TipoDocumento.RUC],
  [TipoCliente.COLEGIO]: [TipoDocumento.RUC],
  [TipoCliente.CLUB]: [TipoDocumento.RUC],
  [TipoCliente.PROMOCION]: [TipoDocumento.DNI, TipoDocumento.RUC],
};

export const DIGITOS_DOCUMENTO: Record<TipoDocumento, number> = {
  [TipoDocumento.DNI]: 8,
  [TipoDocumento.RUC]: 11,
};

export function documentoTieneLongitudValida(tipoDocumento: TipoDocumento, numeroDocumento: string): boolean {
  return new RegExp(`^\\d{${DIGITOS_DOCUMENTO[tipoDocumento]}}$`).test(numeroDocumento ?? '');
}

export interface IdentidadCliente {
  tipo: TipoCliente;
  tipoDocumento: TipoDocumento;
  numeroDocumento?: string | null;
  nombreComercial?: string | null;
}

export function validarIdentidadCliente(identidad: IdentidadCliente): void {
  const permitidos = DOCUMENTOS_PERMITIDOS[identidad.tipo];
  if (!permitidos.includes(identidad.tipoDocumento)) {
    throw new BadRequestException(
      `Para el tipo ${identidad.tipo} el documento debe ser ${permitidos.join(' o ')}.`,
    );
  }
  const numeroDocumento = identidad.numeroDocumento?.trim();
  const dniOmitido = identidad.tipo === TipoCliente.PARTICULAR && !numeroDocumento;
  if (!dniOmitido && (!numeroDocumento || !documentoTieneLongitudValida(identidad.tipoDocumento, numeroDocumento))) {
    throw new BadRequestException(
      `El número de documento debe tener ${DIGITOS_DOCUMENTO[identidad.tipoDocumento]} dígitos para ${identidad.tipoDocumento}.`,
    );
  }
  if (identidad.nombreComercial && identidad.tipoDocumento !== TipoDocumento.RUC) {
    throw new BadRequestException('El nombre comercial solo aplica a clientes con RUC.');
  }
}

export interface DatosContacto {
  nombreCompleto: string;
  email?: string | null;
  telefono?: string | null;
  tipoDocumento?: TipoDocumento | null;
  numeroDocumento?: string | null;
}

export function validarContacto(contacto: DatosContacto): void {
  if (!contacto.nombreCompleto?.trim()) {
    throw new BadRequestException('El nombre completo del contacto es obligatorio.');
  }
  if (!contacto.telefono?.trim() && !contacto.email?.trim()) {
    throw new BadRequestException(`El contacto "${contacto.nombreCompleto}" necesita al menos teléfono o correo.`);
  }
  if (Boolean(contacto.tipoDocumento) !== Boolean(contacto.numeroDocumento)) {
    throw new BadRequestException(
      `El contacto "${contacto.nombreCompleto}" debe registrar tipo y número de documento juntos.`,
    );
  }
  if (contacto.tipoDocumento && !documentoTieneLongitudValida(contacto.tipoDocumento, contacto.numeroDocumento!)) {
    throw new BadRequestException(
      `El documento del contacto "${contacto.nombreCompleto}" debe tener ${DIGITOS_DOCUMENTO[contacto.tipoDocumento]} dígitos.`,
    );
  }
}

export function validarContactoPrincipalUnico(contactos: { esPrincipal?: boolean }[]): void {
  if (contactos.length === 0) {
    throw new BadRequestException('Debe registrar al menos un contacto.');
  }
  if (contactos.filter((c) => c.esPrincipal).length !== 1) {
    throw new BadRequestException('Debe existir exactamente un contacto marcado como principal.');
  }
}

export function limpiarTexto(valor?: string | null): string | undefined {
  const limpio = valor?.trim();
  return limpio ? limpio : undefined;
}
