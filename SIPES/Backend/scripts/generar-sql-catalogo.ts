/**
 * Genera un archivo SQL con los mismos catálogos y tarifas de `prisma/datos/catalogo-sublitex.json`,
 * para pegarlo en el editor SQL de Supabase cuando no se quiere pasar por la API.
 *
 *   npm run catalogos:sql
 *
 * El SQL solo inserta lo que falta (ON CONFLICT DO NOTHING / NOT EXISTS): no modifica ni borra nada.
 */
import * as fs from 'fs';
import * as path from 'path';
import type { DatosCatalogo } from './cargar-catalogos';

const texto = (valor: string) => `'${valor.replace(/'/g, "''")}'`;
const numero = (valor: number) => String(Number(valor));
const identificador = (...partes: string[]) => texto(`cat_${partes.join('_')}`.toLowerCase());

function valores(filas: string[][]): string {
  return filas.map((fila) => `    (${fila.join(', ')})`).join(',\n');
}

export function generarSql(datos: DatosCatalogo, fecha: string): string {
  const productos = valores(
    datos.productos.map((p, i) => [
      identificador('tp', p.codigo),
      texto(p.codigo),
      texto(p.nombre),
      numero(i + 1),
      numero(p.cantidadCamisetas),
      numero(p.cantidadShorts),
      numero(p.cantidadParesMedias),
      numero(p.cantidadFaldas),
    ]),
  );

  const tallas: string[][] = [];
  for (const producto of datos.productos) {
    let orden = 0;
    for (const grupo of producto.tallas) {
      for (const talla of datos.gruposTallas[grupo]) {
        orden++;
        tallas.push([identificador('ta', producto.codigo, talla.codigo), texto(producto.codigo), texto(talla.codigo), texto(talla.etiqueta), numero(orden)]);
      }
    }
  }

  const atributos = valores(
    datos.atributos.map((a, i) => [
      identificador('at', a.codigo),
      texto(a.codigo),
      texto(a.nombre),
      a.obligatorio ? 'true' : 'false',
      a.criticoProduccion ? 'true' : 'false',
      numero(i + 1),
    ]),
  );

  const valoresAtributo: string[][] = [];
  for (const atributo of datos.atributos) {
    atributo.valores.forEach((valor, i) => {
      valoresAtributo.push([identificador('va', atributo.codigo, valor.codigo), texto(atributo.codigo), texto(valor.codigo), texto(valor.etiqueta), numero(i + 1)]);
    });
  }

  const ubicaciones = valores(datos.ubicaciones.map((u, i) => [identificador('ub', u.codigo), texto(u.codigo), texto(u.nombre), numero(i + 1)]));
  const compatibilidades = valores(datos.ubicaciones.flatMap((u) => u.productos.map((p) => [texto(u.codigo), texto(p)])));
  const tarifas = valores(
    datos.tarifas.map((t) => [identificador('tf', t.tipo, t.concepto), texto(t.tipo), texto(t.concepto), numero(t.valor), texto(t.base), t.nota ? texto(t.nota) : 'NULL']),
  );

  return `-- Catálogos y tarifas de Sublitex (${fecha}).
-- Generado por Backend/scripts/generar-sql-catalogo.ts desde Backend/prisma/datos/catalogo-sublitex.json.
-- No lo edite a mano: cambie el JSON y vuelva a generarlo con \`npm run catalogos:sql\`.
--
-- Qué hace: inserta lo que falta. Si un registro ya existe (mismo código), lo deja como está; nunca modifica ni borra.
-- Es seguro ejecutarlo más de una vez.
-- Requisito: la migración 20261023000000_tarifa_base_calculo (columna Tarifa.base) debe estar aplicada.
-- Ejecútelo en el editor SQL de Supabase con el rol postgres, primero en la base de pruebas.

BEGIN;

-- Tipos de producto (cantidades de camisetas, shorts, pares de medias y faldas que incluye cada uno)
INSERT INTO "TipoProducto" (id, codigo, nombre, orden, "cantidadCamisetas", "cantidadShorts", "cantidadParesMedias", "cantidadFaldas")
VALUES
${productos}
ON CONFLICT (codigo) DO NOTHING;

-- Tallas de cada tipo de producto
INSERT INTO "TallaCatalogo" (id, "tipoProductoId", codigo, etiqueta, orden)
SELECT v.id, t.id, v.codigo, v.etiqueta, v.orden
FROM (VALUES
${valores(tallas)}
) AS v(id, producto, codigo, etiqueta, orden)
JOIN "TipoProducto" t ON t.codigo = v.producto
ON CONFLICT ("tipoProductoId", codigo) DO NOTHING;

-- Atributos (solo TELA es obligatorio y crítico para producción)
INSERT INTO "Atributo" (id, codigo, nombre, obligatorio, "criticoProduccion", orden)
VALUES
${atributos}
ON CONFLICT (codigo) DO NOTHING;

-- Valores de cada atributo
INSERT INTO "ValorAtributo" (id, "atributoId", codigo, etiqueta, orden)
SELECT v.id, a.id, v.codigo, v.etiqueta, v.orden
FROM (VALUES
${valores(valoresAtributo)}
) AS v(id, atributo, codigo, etiqueta, orden)
JOIN "Atributo" a ON a.codigo = v.atributo
ON CONFLICT ("atributoId", codigo) DO NOTHING;

-- Ubicaciones de estampado
INSERT INTO "UbicacionPersonalizacion" (id, codigo, nombre, orden)
VALUES
${ubicaciones}
ON CONFLICT (codigo) DO NOTHING;

-- En qué productos se puede usar cada ubicación
INSERT INTO "UbicacionTipoProducto" ("ubicacionId", "tipoProductoId")
SELECT u.id, t.id
FROM (VALUES
${compatibilidades}
) AS v(ubicacion, producto)
JOIN "UbicacionPersonalizacion" u ON u.codigo = v.ubicacion
JOIN "TipoProducto" t ON t.codigo = v.producto
ON CONFLICT DO NOTHING;

-- Tarifas vigentes (no se inserta una tarifa si ya hay una vigente del mismo tipo y concepto)
INSERT INTO "Tarifa" (id, tipo, concepto, valor, base, nota)
SELECT v.id, v.tipo::"TipoTarifa", v.concepto, v.valor, v.base::"BaseTarifa", v.nota
FROM (VALUES
${tarifas}
) AS v(id, tipo, concepto, valor, base, nota)
WHERE NOT EXISTS (
  SELECT 1 FROM "Tarifa" x
  WHERE x.tipo = v.tipo::"TipoTarifa" AND x.concepto = v.concepto AND x.activo AND x."vigenteHasta" IS NULL
);

COMMIT;

-- Revisión: ejecute estas consultas después para comprobar el resultado.
-- SELECT codigo, nombre, "cantidadCamisetas" AS camisetas, "cantidadShorts" AS shorts, "cantidadParesMedias" AS medias, "cantidadFaldas" AS faldas, activo FROM "TipoProducto" ORDER BY orden;
-- SELECT t.codigo AS producto, count(*) AS tallas FROM "TallaCatalogo" c JOIN "TipoProducto" t ON t.id = c."tipoProductoId" GROUP BY t.codigo ORDER BY t.codigo;
-- SELECT a.codigo, a.obligatorio, a."criticoProduccion", count(v.id) AS valores FROM "Atributo" a LEFT JOIN "ValorAtributo" v ON v."atributoId" = a.id GROUP BY a.id ORDER BY a.orden;
-- SELECT tipo, concepto, valor, base, activo FROM "Tarifa" WHERE "vigenteHasta" IS NULL ORDER BY tipo, concepto;
`;
}

function principal() {
  const archivo = path.resolve(__dirname, '../prisma/datos/catalogo-sublitex.json');
  const salida = path.resolve(__dirname, '../prisma/datos/catalogo-sublitex.sql');
  const datos = JSON.parse(fs.readFileSync(archivo, 'utf8')) as DatosCatalogo & { version?: string };
  fs.writeFileSync(salida, generarSql(datos, datos.version ?? ''), 'utf8');
  console.log(`SQL escrito en ${salida}`);
}

if (require.main === module) principal();
