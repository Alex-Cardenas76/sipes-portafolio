import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { ClienteApi, DatosCatalogo, cargarCatalogos } from '../../scripts/cargar-catalogos';
import { generarSql } from '../../scripts/generar-sql-catalogo';

const URL_DUENO = process.env.SIPES_TEST_URL_DUENO;
const URL_APP = process.env.SIPES_TEST_URL_APP;
if (!URL_DUENO || !URL_APP) {
  throw new Error('Defina SIPES_TEST_URL_DUENO y SIPES_TEST_URL_APP apuntando a una base desechable.');
}
process.env.DATABASE_URL = URL_APP;
process.env.JWT_SECRET = 'secreto-solo-para-pruebas';
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const RAIZ = path.resolve(__dirname, '../../src');
const cargar = (ruta: string) => require(path.join(RAIZ, ruta));

let total = 0;
let fallos = 0;

async function prueba(nombre: string, fn: () => Promise<void>) {
  total++;
  try {
    await fn();
    console.log(`OK    ${nombre}`);
  } catch (error: any) {
    fallos++;
    console.log(`FALLA ${nombre}\n      ${String(error?.message ?? error).split('\n').filter(Boolean).slice(0, 8).join('\n      ')}`);
  }
}

function igual(real: unknown, esperado: unknown, detalle = '') {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) {
    throw new Error(`esperado ${JSON.stringify(esperado)} y se obtuvo ${JSON.stringify(real)} ${detalle}`);
  }
}

async function principal() {
  const { PrismaModule } = cargar('core/prisma/prisma.module');
  const { PrismaExceptionFilter } = cargar('core/filters/prisma-exception.filter');
  const { OcultarCamposInternosInterceptor } = cargar('core/interceptors/ocultar-campos-internos.interceptor');
  const { AuthModule } = cargar('modules/1-nucleo-comercial/auth/auth.module');
  const { CatalogoModule } = cargar('modules/1-nucleo-comercial/catalogos/catalogo.module');

  const modulo = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }]), PrismaModule, AuthModule, CatalogoModule],
    providers: [
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      { provide: APP_INTERCEPTOR, useClass: OcultarCamposInternosInterceptor },
    ],
  }).compile();
  const app = modulo.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  await app.listen(0);
  const base = (await app.getUrl()).replace('[::1]', 'localhost');

  const dueno = new PrismaClient({ datasourceUrl: URL_DUENO });
  const hash = await bcrypt.hash('Admin12345', 10);
  await dueno.$executeRaw`INSERT INTO "Usuario"(id,nombre,email,"passwordHash",rol,"actualizadoEn") VALUES ('usr_admin','Administración','admin@sublitex.com',${hash},'ADMINISTRADOR'::"RolUsuario",CURRENT_TIMESTAMP)`;

  const datos = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../prisma/datos/catalogo-sublitex.json'), 'utf8')) as DatosCatalogo;
  const esperado = {
    tipos: datos.productos.length,
    tallas: datos.productos.reduce((suma, producto) => suma + producto.tallas.reduce((s, grupo) => s + datos.gruposTallas[grupo].length, 0), 0),
    atributos: datos.atributos.length,
    valores: datos.atributos.reduce((suma, atributo) => suma + atributo.valores.length, 0),
    ubicaciones: datos.ubicaciones.length,
    compatibilidades: datos.ubicaciones.reduce((suma, ubicacion) => suma + ubicacion.productos.length, 0),
    tarifas: datos.tarifas.length,
  };
  const porCrear = Object.values(esperado).reduce((suma, valor) => suma + valor, 0);
  const contar = async () => {
    const [fila]: any[] = await dueno.$queryRaw`SELECT
      (SELECT count(*)::int FROM "TipoProducto") AS tipos,
      (SELECT count(*)::int FROM "TallaCatalogo") AS tallas,
      (SELECT count(*)::int FROM "Atributo") AS atributos,
      (SELECT count(*)::int FROM "ValorAtributo") AS valores,
      (SELECT count(*)::int FROM "UbicacionPersonalizacion") AS ubicaciones,
      (SELECT count(*)::int FROM "UbicacionTipoProducto") AS compatibilidades,
      (SELECT count(*)::int FROM "Tarifa") AS tarifas`;
    return fila;
  };

  const sesion = async () => {
    const api = new ClienteApi(base);
    await api.iniciarSesion('admin@sublitex.com', 'Admin12345');
    return api;
  };
  const silencio = () => undefined;

  console.log('--- Carga de catálogos y tarifas');
  await prueba('la simulación informa lo que crearía y no escribe nada', async () => {
    const resumen = await cargarCatalogos(await sesion(), datos, false, silencio);
    igual(resumen.creados, porCrear);
    igual(resumen.errores, []);
    igual(await contar(), { tipos: 0, tallas: 0, atributos: 0, valores: 0, ubicaciones: 0, compatibilidades: 0, tarifas: 0 });
  });
  await prueba('aplicar crea todo el catálogo sin errores', async () => {
    const resumen = await cargarCatalogos(await sesion(), datos, true, silencio);
    igual(resumen.errores, []);
    igual(resumen.creados, porCrear);
    igual(await contar(), esperado);
  });
  await prueba('repetir la carga es idempotente: no crea nada y no marca diferencias', async () => {
    const resumen = await cargarCatalogos(await sesion(), datos, true, silencio);
    igual(resumen.creados, 0);
    igual(resumen.existentes, porCrear);
    igual(resumen.diferencias, []);
    igual(await contar(), esperado);
  });
  await prueba('un precio distinto en la base se informa y no se modifica', async () => {
    await dueno.$executeRaw`UPDATE "Tarifa" SET valor = 99 WHERE tipo = 'PRODUCTO'::"TipoTarifa" AND concepto = 'KIT_COMPLETO'`;
    const resumen = await cargarCatalogos(await sesion(), datos, true, silencio);
    igual(resumen.creados, 0);
    igual(resumen.diferencias.length, 1);
    const [fila]: any[] = await dueno.$queryRaw`SELECT valor::text AS valor FROM "Tarifa" WHERE concepto = 'KIT_COMPLETO'`;
    igual(fila.valor, '99.00');
  });
  await prueba('los códigos y bases quedaron como en el archivo', async () => {
    const filas: any[] = await dueno.$queryRaw`SELECT concepto, base::text AS base FROM "Tarifa" WHERE tipo IN ('TELA'::"TipoTarifa", 'CUELLO'::"TipoTarifa") ORDER BY concepto`;
    igual(
      filas.map((fila) => [fila.concepto, fila.base]),
      [['CAMISERO', 'CAMISETA'], ['HEXAGONAL', 'PRENDA'], ['LABRADA', 'PRENDA'], ['MARATHON', 'CAMISETA'], ['NOVA_SIN_FORRO', 'PRENDA'], ['PALMEIRA', 'CAMISETA'], ['PUMA', 'CAMISETA']],
    );
    const [tela]: any[] = await dueno.$queryRaw`SELECT obligatorio, "criticoProduccion" FROM "Atributo" WHERE codigo = 'TELA'`;
    igual([tela.obligatorio, tela.criticoProduccion], [true, true]);
  });

  await prueba('el SQL para Supabase está al día con el JSON (npm run catalogos:sql)', async () => {
    const sql = fs.readFileSync(path.resolve(__dirname, '../../prisma/datos/catalogo-sublitex.sql'), 'utf8');
    const version = (datos as DatosCatalogo & { version?: string }).version ?? '';
    igual(sql === generarSql(datos, version), true, 'regenere el archivo con npm run catalogos:sql');
  });

  console.log(`\nResultado: ${total - fallos}/${total} pruebas correctas`);
  await app.close();
  await dueno.$disconnect();
  process.exit(fallos === 0 ? 0 : 1);
}

principal().catch((error) => {
  console.error('ERROR FATAL', error);
  process.exit(2);
});
