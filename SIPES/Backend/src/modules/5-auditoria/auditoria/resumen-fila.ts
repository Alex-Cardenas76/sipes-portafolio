import { Prisma } from '@prisma/client';

export type ValorJson = string | number | boolean | null;
export type ResumenFila = Record<string, ValorJson>;

export interface DiferenciaCampo {
  campo: string;
  anterior: ValorJson;
  nuevo: ValorJson;
}

const CAMPOS_OMITIDOS = new Set(['actualizadoEn', 'passwordHash', 'tokenHash']);

function comoValorJson(valor: unknown): ValorJson | undefined {
  if (valor === null) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') return valor;
  if (Prisma.Decimal.isDecimal(valor)) return (valor as Prisma.Decimal).toFixed(2);
  return undefined;
}

export function resumirFila(fila: object | null | undefined): ResumenFila {
  const resumen: ResumenFila = {};
  if (!fila) return resumen;

  for (const [campo, valor] of Object.entries(fila)) {
    if (CAMPOS_OMITIDOS.has(campo)) continue;
    const convertido = comoValorJson(valor);
    if (convertido !== undefined) resumen[campo] = convertido;
  }
  return resumen;
}

export function diferenciasEntre(antes: object | null | undefined, despues: object | null | undefined): DiferenciaCampo[] {
  const anterior = resumirFila(antes);
  const nuevo = resumirFila(despues);
  const campos = new Set([...Object.keys(anterior), ...Object.keys(nuevo)]);

  const diferencias: DiferenciaCampo[] = [];
  for (const campo of [...campos].sort()) {
    const valorAnterior = anterior[campo] ?? null;
    const valorNuevo = nuevo[campo] ?? null;
    if (valorAnterior !== valorNuevo) diferencias.push({ campo, anterior: valorAnterior, nuevo: valorNuevo });
  }
  return diferencias;
}
