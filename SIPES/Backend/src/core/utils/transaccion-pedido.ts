import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { estadoHttpDeRegla, extraerErrorBaseDatos } from './errores-reglas-bd';

const CODIGOS_TRANSITORIOS = new Set(['P2034', '40001', '40P01']);
const INTENTOS_MAXIMOS = 3;
const PROFUNDIDAD_CAUSAS = 3;

interface DatosError {
  code?: unknown;
  sqlState?: unknown;
  meta?: { code?: unknown; sqlState?: unknown; message?: unknown };
  cause?: unknown;
  message?: unknown;
}

export interface OpcionesTransaccion {
  maxWait?: number;
  timeout?: number;
}

export function esErrorTransitorio(error: unknown): boolean {
  let actual: unknown = error;

  for (let nivel = 0; nivel < PROFUNDIDAD_CAUSAS && actual && typeof actual === 'object'; nivel++) {
    const dato = actual as DatosError;
    const codigos = [dato.code, dato.sqlState, dato.meta?.code, dato.meta?.sqlState];
    if (codigos.some((codigo) => typeof codigo === 'string' && CODIGOS_TRANSITORIOS.has(codigo))) return true;
    if (typeof dato.message === 'string' && /deadlock detected|could not serialize access/i.test(dato.message)) return true;
    actual = dato.cause;
  }

  return false;
}

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function ejecutarConReintento<T>(operacion: () => Promise<T>, maximoIntentos = INTENTOS_MAXIMOS): Promise<T> {
  for (let intento = 1; ; intento++) {
    try {
      return await operacion();
    } catch (error) {
      if (!esErrorTransitorio(error) || intento >= maximoIntentos) throw error;
      await esperar(25 * 2 ** (intento - 1) + Math.floor(Math.random() * 25));
    }
  }
}

export async function bloquearPedido(tx: Prisma.TransactionClient, pedidoId: string): Promise<void> {
  const filas = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "Pedido" WHERE id = ${pedidoId} FOR UPDATE`;
  if (!filas.length) throw new NotFoundException('Pedido no encontrado: ' + pedidoId);
}

export function transaccionConPedidoBloqueado<T>(
  prisma: PrismaService,
  pedidoId: string,
  operar: (tx: Prisma.TransactionClient) => Promise<T>,
  opciones: OpcionesTransaccion = {},
): Promise<T> {
  return ejecutarConReintento(() =>
    prisma.$transaction(
      async (tx) => {
        await bloquearPedido(tx, pedidoId);
        return operar(tx);
      },
      { maxWait: opciones.maxWait ?? 5_000, timeout: opciones.timeout ?? 10_000 },
    ),
  );
}

export function traducirErrorDeRegla(error: unknown): never {
  const errorBaseDatos = extraerErrorBaseDatos(error);
  if (errorBaseDatos?.codigo !== 'P0001') throw error;

  const estado = estadoHttpDeRegla(errorBaseDatos.mensaje);
  if (estado === HttpStatus.FORBIDDEN) throw new ForbiddenException(errorBaseDatos.mensaje);
  if (estado === HttpStatus.NOT_FOUND) throw new NotFoundException(errorBaseDatos.mensaje);
  if (estado === HttpStatus.CONFLICT) throw new ConflictException(errorBaseDatos.mensaje);
  throw new BadRequestException(errorBaseDatos.mensaje);
}
