import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { CODIGO_ATRIBUTO_CORTE } from '../../../core/utils/reglas-comerciales';

export async function validarCorteIndividual(db: Prisma.TransactionClient, corteGrupo: string | null | undefined, id?: string | null) {
  if (id == null) return;
  if (corteGrupo !== null) throw new BadRequestException('El corte se toma del grupo.');
  const valor = await db.valorAtributo.findFirst({
    where: { id, activo: true, atributo: { codigo: CODIGO_ATRIBUTO_CORTE, activo: true } },
    select: { id: true },
  });
  if (!valor) throw new BadRequestException('Selecciona un corte activo del catálogo.');
}

export function normalizarCorte(valor: string) {
  return valor.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
}
