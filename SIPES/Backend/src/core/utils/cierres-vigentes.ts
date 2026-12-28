import { BadRequestException } from '@nestjs/common';
import { Prisma, TipoBloque } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CierreVigente {
  id: string;
  numero: number;
}

export interface CierresVigentes {
  diseno: CierreVigente;
  lista: CierreVigente;
}

export async function cierresVigentes(
  cliente: PrismaService | Prisma.TransactionClient,
  pedidoId: string,
): Promise<CierresVigentes> {
  const bloques = await cliente.bloquePedido.findMany({
    where: { pedidoId, tipo: { in: [TipoBloque.DISENO, TipoBloque.LISTA] }, estado: 'CERRADO' },
    select: { tipo: true, versiones: { orderBy: { numero: 'desc' }, take: 1, select: { id: true, numero: true } } },
  });
  const diseno = bloques.find((bloque) => bloque.tipo === TipoBloque.DISENO)?.versiones[0];
  const lista = bloques.find((bloque) => bloque.tipo === TipoBloque.LISTA)?.versiones[0];
  if (!diseno || !lista) throw new BadRequestException('Diseño y Lista deben estar cerrados para continuar.');
  return { diseno, lista };
}
