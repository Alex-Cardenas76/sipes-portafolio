import { CODIGO_ATRIBUTO_CORTE } from './reglas-comerciales';

export interface CorteBase {
  id?: string;
  codigo: string;
  etiqueta: string;
}

export interface ExcepcionDeValor {
  atributoCodigo: string;
  valorId?: string;
  valorCodigo: string;
  valorEtiqueta: string;
}

export interface CorteEfectivo extends CorteBase {
  /** Verdadero cuando la prenda tiene una excepción de corte distinta del corte de su grupo. */
  esExcepcion: boolean;
}

/**
 * Corte con el que se fabrica una prenda: por defecto el de su grupo y, si la prenda tiene una excepción de corte, esa
 * excepción. Es null solo cuando ni el grupo ni la prenda tienen corte registrado.
 */
export function corteEfectivo(excepciones: ExcepcionDeValor[], corteDelGrupo: CorteBase | null | undefined): CorteEfectivo | null {
  const excepcion = excepciones.find((candidata) => candidata.atributoCodigo === CODIGO_ATRIBUTO_CORTE);
  if (excepcion) {
    return { ...(excepcion.valorId ? { id: excepcion.valorId } : {}), codigo: excepcion.valorCodigo, etiqueta: excepcion.valorEtiqueta, esExcepcion: true };
  }
  if (!corteDelGrupo) return null;
  return { ...(corteDelGrupo.id ? { id: corteDelGrupo.id } : {}), codigo: corteDelGrupo.codigo, etiqueta: corteDelGrupo.etiqueta, esExcepcion: false };
}
