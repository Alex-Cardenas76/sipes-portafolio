import { createHash } from 'crypto';
import { PrismaClient } from '@prisma/client';

const url = process.env.SIPES_TEST_URL_DUENO ?? process.env.DATABASE_URL;
if (!url) throw new Error('Defina SIPES_TEST_URL_DUENO o DATABASE_URL.');

const prisma = new PrismaClient({ datasourceUrl: url });

async function principal() {
  const versiones = await prisma.$queryRaw<Array<{
    id: string;
    numero: number;
    tipo: string;
    hashContenido: string | null;
    contenidoCanonico: string;
  }>>`
    SELECT vb.id, vb.numero, b.tipo::text AS tipo,
           vb."hashContenido", vb.contenido::text AS "contenidoCanonico"
    FROM "VersionBloque" vb
    JOIN "BloquePedido" b ON b.id = vb."bloqueId"
    ORDER BY b.tipo, vb."bloqueId", vb.numero
  `;

  if (versiones.length === 0) {
    throw new Error('Supabase no contiene snapshots para verificar.');
  }

  for (const version of versiones) {
    const recalculado = createHash('sha256')
      .update(version.contenidoCanonico, 'utf8')
      .digest('hex');
    if (version.hashContenido !== recalculado) {
      throw new Error(`Hash inválido en ${version.tipo} versión ${version.numero} (${version.id}).`);
    }
  }

  console.log(`OK: ${versiones.length} snapshots verificados con SHA-256 canónico.`);
}

principal()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
