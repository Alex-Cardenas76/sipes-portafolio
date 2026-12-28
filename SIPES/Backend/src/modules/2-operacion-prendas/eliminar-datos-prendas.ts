import type { Prisma } from '@prisma/client';

export async function eliminarDatosPrendas(tx: Prisma.TransactionClient, prendas: Prisma.PrendaWhereInput) {
  // Los disparadores necesitan consultar la prenda para validar que la Lista sigue abierta.
  await tx.personalizacion.deleteMany({ where: { prenda: prendas } });
  await tx.excepcionPrenda.deleteMany({ where: { prenda: prendas } });
}
