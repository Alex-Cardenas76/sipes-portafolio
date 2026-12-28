import { Prisma } from '@prisma/client';
import { CODIGO_ATRIBUTO_CORTE } from '../../../core/utils/reglas-comerciales';

type Lectura = Pick<Prisma.TransactionClient, 'atributo' | 'grupo' | 'valorConfiguracionDiseno'>;

export async function valorBaseExcepcion(
  db: Lectura,
  prenda: { disenoId: string | null; grupoId: string },
  atributoId: string,
): Promise<string | null> {
  const atributo = await db.atributo.findUnique({ where: { id: atributoId }, select: { codigo: true } });
  if (atributo?.codigo === CODIGO_ATRIBUTO_CORTE) {
    const grupo = await db.grupo.findUnique({ where: { id: prenda.grupoId }, select: { corteValorId: true } });
    return grupo?.corteValorId ?? null;
  }
  const base = await db.valorConfiguracionDiseno.findFirst({
    where: { configuracionDiseno: { disenoId: prenda.disenoId ?? '' }, atributoId },
    select: { valorAtributoId: true },
  });
  return base?.valorAtributoId ?? null;
}
