import { HttpStatus } from '@nestjs/common';

export interface ErrorBaseDatos {
  codigo: string;
  mensaje: string;
}

interface DatosError {
  code?: unknown;
  message?: unknown;
  meta?: { code?: unknown; message?: unknown };
}

const PATRON_POSTGRES = /code:\s*"([0-9A-Z]{5})",\s*message:\s*"((?:[^"\\]|\\.)*)"/;
const PATRON_ERROR = /ERROR:\s*([^\n]+)/;

const NO_AUTORIZADO = /no autorizado|^solo /i;
const INEXISTENTE = /inexistente/i;
const PRECONDICION = /\bexige\b|\brequiere\b|\bdebe\b|\bnecesita\b|\bfalta/i;
const CONFLICTO =
  /cerrad[oa]|inmutable|congelad|terminal|append-only|protegid|histórico|no se permiten cambios|no se admiten|no admite|no se elimina|no se modifica|no se edita|ya está|ya no puede/i;

function textoSeguro(valor: unknown): string {
  return typeof valor === 'string' ? valor : '';
}

export function extraerErrorBaseDatos(error: unknown): ErrorBaseDatos | null {
  const dato = (error ?? {}) as DatosError;

  if (dato.code === 'P2010' && typeof dato.meta?.code === 'string') {
    const texto = textoSeguro(dato.meta.message);
    const coincidencia = PATRON_ERROR.exec(texto);
    return { codigo: dato.meta.code, mensaje: (coincidencia ? coincidencia[1] : texto).trim() };
  }

  const coincidencia = PATRON_POSTGRES.exec(textoSeguro(dato.message));
  if (coincidencia) {
    return { codigo: coincidencia[1], mensaje: coincidencia[2].replace(/\\"/g, '"').trim() };
  }

  return null;
}

export function estadoHttpDeRegla(mensaje: string): number {
  if (NO_AUTORIZADO.test(mensaje)) return HttpStatus.FORBIDDEN;
  if (INEXISTENTE.test(mensaje)) return HttpStatus.NOT_FOUND;
  if (PRECONDICION.test(mensaje)) return HttpStatus.BAD_REQUEST;
  if (CONFLICTO.test(mensaje)) return HttpStatus.CONFLICT;
  return HttpStatus.BAD_REQUEST;
}
