import { createHash } from 'crypto';
import { PrismaClient } from '@prisma/client';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL no está definida.');

const prisma = new PrismaClient({ datasourceUrl: url });
const ROLLBACK_PRUEBA = 'ROLLBACK_PRUEBA_HASH_SNAPSHOT';
let comprobadas = 0;

async function principal() {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO "Usuario" (id, nombre, email, "passwordHash", rol, "actualizadoEn")
        VALUES ('hash_usr', 'Recepción Hash', 'hash@sipes.test', 'no-login', 'RECEPCIONISTA'::"RolUsuario", CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "Cliente" (id, tipo, "tipoDocumento", "numeroDocumento", "nombreFacturacion", "actualizadoEn")
        VALUES ('hash_cli', 'PARTICULAR'::"TipoCliente", 'DNI'::"TipoDocumento", '00000001', 'Cliente Hash', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "TipoProducto" (id, codigo, nombre, "cantidadCamisetas")
        VALUES ('hash_prod', 'HASH_CAMISETA', 'Camiseta Hash', 1)
      `;
      await tx.$executeRaw`
        INSERT INTO "TallaCatalogo" (id, "tipoProductoId", codigo, etiqueta)
        VALUES ('hash_talla', 'hash_prod', 'M', 'M')
      `;
      await tx.$executeRaw`
        INSERT INTO "Pedido" (
          id, codigo, "clienteId", "responsableInternoId", estado,
          "creadoPorId", "actualizadoEn"
        ) VALUES (
          'hash_ped', 'HASH-0001', 'hash_cli', 'hash_usr',
          'EN_RECOLECCION'::"EstadoPedido", 'hash_usr', CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "Diseno" (
          id, "pedidoId", nombre, "tipoJugador", "creadoPorId", "actualizadoEn"
        ) VALUES (
          'hash_dis', 'hash_ped', 'Principal Hash', 'JUGADOR'::"TipoJugador",
          'hash_usr', CURRENT_TIMESTAMP
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "DisenoTipoProducto" ("disenoId", "tipoProductoId")
        VALUES ('hash_dis', 'hash_prod')
      `;
      await tx.$executeRaw`INSERT INTO "Atributo" (id, codigo, nombre) VALUES ('hash_atr_corte', 'HASH_CORTE', 'Corte hash')`;
      await tx.$executeRaw`INSERT INTO "ValorAtributo" (id, "atributoId", codigo, etiqueta) VALUES ('hash_val_corte', 'hash_atr_corte', 'RECTO', 'Recto')`;
      await tx.$executeRaw`
        INSERT INTO "Grupo" (
          id, "pedidoId", nombre, "tipoProductoId", "cantidadContratada", "politicaNumeracion", "corteValorId"
        ) VALUES (
          'hash_gru', 'hash_ped', 'Jugadores Hash', 'hash_prod', 1,
          'LIBRE'::"PoliticaNumeracion", 'hash_val_corte'
        )
      `;
      await tx.$executeRaw`
        INSERT INTO "Participante" (id, "grupoId", "nombrePersona", "actualizadoEn")
        VALUES ('hash_par', 'hash_gru', 'Participante Hash', CURRENT_TIMESTAMP)
      `;
      await tx.$executeRaw`
        INSERT INTO "Prenda" (
          id, "participanteId", "grupoId", "tipoProductoId", "tallaId", "disenoId",
          "nombreEnPrenda", numero, genero, "tipoPrenda", "politicaNumeracion", "actualizadoEn"
        ) VALUES (
          'hash_pre', 'hash_par', 'hash_gru', 'hash_prod', 'hash_talla', 'hash_dis',
          'HASH', '10', 'SIN_ESPECIFICAR'::"Genero", 'VENTA'::"TipoPrenda",
          'LIBRE'::"PoliticaNumeracion", CURRENT_TIMESTAMP
        )
      `;

      const contenido = (numero: string) => ({
        schemaVersion: '1.0',
        tipoBloque: 'LISTA',
        pedido: { id: 'hash_ped', codigo: 'HASH-0001' },
        datos: {
          grupos: [{
            id: 'hash_gru',
            nombre: 'Jugadores Hash',
            producto: { id: 'hash_prod', codigo: 'HASH_CAMISETA', nombre: 'Camiseta Hash' },
            cantidadContratada: 1,
            cantidadReal: 1,
            justificacionDiferenciaCantidad: null,
            politicaNumeracion: 'LIBRE',
            participantes: [{
              id: 'hash_par',
              nombrePersona: 'Participante Hash',
              prendas: [{
                id: 'hash_pre', nombreEnPrenda: 'HASH', numero,
                genero: 'SIN_ESPECIFICAR', tipoPrenda: 'VENTA', esArquero: false,
                talla: { id: 'hash_talla', codigo: 'M', etiqueta: 'M' },
                tallaShort: null,
                diseno: { id: 'hash_dis', nombre: 'Principal Hash', tipoJugador: 'JUGADOR' },
                excepciones: [], personalizaciones: [],
              }],
            }],
          }],
        },
      });

      await tx.$queryRaw`
        SELECT sipes_cerrar_bloque(
          'hash_ped', 'LISTA'::"TipoBloque", 'RECEPCIONISTA'::"CanalCierre",
          'hash_usr', NULL, ${JSON.stringify(contenido('10'))}::jsonb, 'Primera versión hash'
        )
      `;
      await tx.$queryRaw`
        SELECT sipes_reabrir_bloque(
          'hash_ped', 'LISTA'::"TipoBloque", 'hash_usr', 'Corregir dorsal para segunda versión'
        )::text AS resultado
      `;
      await tx.$executeRaw`UPDATE "Prenda" SET numero = '11', "actualizadoEn" = CURRENT_TIMESTAMP WHERE id = 'hash_pre'`;
      await tx.$queryRaw`
        SELECT sipes_cerrar_bloque(
          'hash_ped', 'LISTA'::"TipoBloque", 'RECEPCIONISTA'::"CanalCierre",
          'hash_usr', NULL, ${JSON.stringify(contenido('11'))}::jsonb, 'Segunda versión hash'
        )
      `;

      const versiones = await tx.$queryRaw<Array<{
        numero: number;
        hashContenido: string;
        contenidoCanonico: string;
      }>>`
        SELECT numero, "hashContenido", contenido::text AS "contenidoCanonico"
        FROM "VersionBloque" vb
        JOIN "BloquePedido" b ON b.id = vb."bloqueId"
        WHERE b."pedidoId" = 'hash_ped' AND b.tipo = 'LISTA'
        ORDER BY numero
      `;

      if (versiones.length !== 2) throw new Error(`Se esperaban 2 versiones y se obtuvieron ${versiones.length}.`);
      for (const version of versiones) {
        const recalculado = createHash('sha256').update(version.contenidoCanonico, 'utf8').digest('hex');
        if (recalculado !== version.hashContenido) {
          throw new Error(`Hash incorrecto en la versión ${version.numero}.`);
        }
      }
      if (versiones[0].hashContenido === versiones[1].hashContenido) {
        throw new Error('Las versiones antes y después de corregir el dorsal tienen el mismo hash.');
      }
      comprobadas = versiones.length;
      throw new Error(ROLLBACK_PRUEBA);
    }, { maxWait: 15_000, timeout: 60_000 });
  } catch (error) {
    if (!(error instanceof Error) || error.message !== ROLLBACK_PRUEBA) throw error;
  }

  console.log(`OK: ${comprobadas} snapshots recalculados; la transacción de prueba fue revertida.`);
}

principal()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
