import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ModulesContainer } from '@nestjs/core/injector/modules-container';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaClient } from '@prisma/client';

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
const SALIDA = process.env.SIPES_MATRIZ_SALIDA;
const cargar = (ruta: string) => require(path.join(RAIZ, ruta));

const ROLES = ['ADMINISTRADOR', 'RECEPCIONISTA', 'DISENO', 'OPERARIO_PRODUCCION', 'DESPACHO'] as const;
const METODOS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'ALL', 'OPTIONS', 'HEAD'];
const OMITIR = new Set(['POST /api/auth/login', 'POST /api/auth/verificacion-correo/lote']);

interface Ruta {
  metodo: string;
  plantilla: string;
  url: string;
  roles: string[] | null;
}

function unir(...partes: string[]): string {
  return '/' + partes.map((parte) => parte.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
}

function descubrir(contenedor: Map<unknown, any>): Ruta[] {
  const rutas: Ruta[] = [];
  const vistos = new Set<unknown>();
  for (const modulo of contenedor.values()) {
    for (const envoltorio of modulo.controllers.values()) {
      const clase = envoltorio.metatype as Function | undefined;
      if (!clase || vistos.has(clase)) continue;
      vistos.add(clase);
      const prefijo: string = Reflect.getMetadata('path', clase) ?? '';
      const rolesClase: string[] | undefined = Reflect.getMetadata('roles', clase);
      for (const nombre of Object.getOwnPropertyNames(clase.prototype)) {
        if (nombre === 'constructor') continue;
        const manejador = clase.prototype[nombre];
        if (typeof manejador !== 'function') continue;
        const metodo = Reflect.getMetadata('method', manejador);
        if (metodo === undefined) continue;
        const subrutas: string[] = [].concat(Reflect.getMetadata('path', manejador) ?? '');
        const rolesMetodo: string[] | undefined = Reflect.getMetadata('roles', manejador);
        for (const subruta of subrutas) {
          const plantilla = unir(prefijo, subruta);
          rutas.push({
            metodo: METODOS[metodo],
            plantilla,
            url: plantilla.replace(/:(\w+)/g, (_t, nombreParam: string) => (nombreParam === 'tipo' ? 'DISENO' : 'x')),
            roles: rolesMetodo ?? rolesClase ?? null,
          });
        }
      }
    }
  }
  return rutas.sort((a, b) => (a.plantilla + a.metodo).localeCompare(b.plantilla + b.metodo));
}

async function principal() {
  const { PrismaModule } = cargar('core/prisma/prisma.module');
  const { SaludModule } = cargar('core/salud/salud.module');
  const { PrismaExceptionFilter } = cargar('core/filters/prisma-exception.filter');
  const { OcultarCamposInternosInterceptor } = cargar('core/interceptors/ocultar-campos-internos.interceptor');
  const { AuthModule } = cargar('modules/1-nucleo-comercial/auth/auth.module');
  const { ClienteModule } = cargar('modules/1-nucleo-comercial/clientes/cliente.module');
  const { CatalogoModule } = cargar('modules/1-nucleo-comercial/catalogos/catalogo.module');
  const { PedidoModule } = cargar('modules/1-nucleo-comercial/pedidos/pedido.module');
  const { BloqueModule } = cargar('modules/1-nucleo-comercial/bloques/bloque.module');
  const { OperacionPrendasModule } = cargar('modules/2-operacion-prendas/operacion-prendas.module');
  const { DominioDisenoModule } = cargar('modules/3-diseno/dominio-diseno.module');
  const { ComercialModule } = cargar('modules/1-nucleo-comercial/comercial/comercial.module');
  const { RegalosModule } = cargar('modules/1-nucleo-comercial/regalos/regalos.module');
  const { EntregaModule } = cargar('modules/1-nucleo-comercial/entrega/entrega.module');
  const { TallerProduccionModule } = cargar('modules/4-taller-produccion/taller-produccion.module');
  const { DominioAuditoriaModule } = cargar('modules/5-auditoria/dominio-auditoria.module');

  const modulo = await Test.createTestingModule({
    imports: [
      ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100_000 }]),
      PrismaModule,
      SaludModule,
      AuthModule,
      ClienteModule,
      CatalogoModule,
      PedidoModule,
      BloqueModule,
      OperacionPrendasModule,
      DominioDisenoModule,
      ComercialModule,
      RegalosModule,
      EntregaModule,
      TallerProduccionModule,
      DominioAuditoriaModule,
    ],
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
  const firmador = app.get(JwtService, { strict: false });
  const tokens: Record<string, string> = {};
  for (const rol of ROLES) {
    const id = `usr_${rol.toLowerCase()}`;
    await dueno.$executeRaw`INSERT INTO "Usuario"(id,nombre,email,"passwordHash",rol,"actualizadoEn") VALUES (${id},${rol},${id + '@sublitex.com'},'sin-login',${rol}::"RolUsuario",CURRENT_TIMESTAMP)`;
    tokens[rol] = firmador.sign({ sub: id, email: `${id}@sublitex.com`, rol });
  }
  const tokenDesactivado = firmador.sign({ sub: 'usr_inexistente', email: 'x@sublitex.com', rol: 'ADMINISTRADOR' });

  const rutas = descubrir(app.get(ModulesContainer));
  const llamar = async (ruta: Ruta, token: string | null) => {
    const cabeceras: Record<string, string> = {};
    if (token) cabeceras.Authorization = `Bearer ${token}`;
    const lleva = ['POST', 'PUT', 'PATCH'].includes(ruta.metodo);
    if (lleva) cabeceras['Content-Type'] = 'application/json';
    const respuesta = await fetch(base + ruta.url, { method: ruta.metodo, headers: cabeceras, body: lleva ? '{}' : undefined });
    await respuesta.text();
    return respuesta.status;
  };

  const fallos: string[] = [];
  const avisos: string[] = [];
  const filas: string[] = [];
  let llamadas = 0;

  for (const ruta of rutas) {
    const etiqueta = `${ruta.metodo} ${ruta.plantilla}`;
    if (OMITIR.has(etiqueta)) continue;

    const sinToken = await llamar(ruta, null);
    const conTokenInvalido = await llamar(ruta, 'no.es.un.jwt');
    const conUsuarioInexistente = await llamar(ruta, tokenDesactivado);
    llamadas += 3;
    const autenticada = sinToken === 401;

    if (autenticada) {
      if (conTokenInvalido !== 401) fallos.push(`${etiqueta}: un JWT inválido respondió ${conTokenInvalido} y no 401`);
      if (conUsuarioInexistente !== 401) fallos.push(`${etiqueta}: un JWT de un usuario que no existe respondió ${conUsuarioInexistente} y no 401`);
    } else if (sinToken >= 500) {
      fallos.push(`${etiqueta}: sin token respondió ${sinToken}`);
    }

    const estados: Record<string, number> = {};
    for (const rol of ROLES) {
      const estado = await llamar(ruta, tokens[rol]);
      llamadas++;
      estados[rol] = estado;
      if (estado >= 500) fallos.push(`${etiqueta}: ${rol} provocó ${estado}`);
      if (!autenticada) continue;
      if (estado === 401) fallos.push(`${etiqueta}: ${rol} con JWT válido respondió 401`);
      if (ruta.roles) {
        const permitido = ruta.roles.includes(rol);
        if (!permitido && estado !== 403) fallos.push(`${etiqueta}: ${rol} no tiene permiso y respondió ${estado} y no 403`);
        if (permitido && estado === 403) avisos.push(`${etiqueta}: ${rol} está permitido por @Roles pero el servicio respondió 403`);
      }
    }

    const permitidos = !autenticada ? 'pública' : ruta.roles ? ruta.roles.join(', ') : 'sin @Roles (el servicio puede restringir)';
    const resultado = !autenticada
      ? `sin token ${sinToken}`
      : ROLES.map((rol) => `${rol[0]}${rol.includes('_') ? rol.split('_')[1][0] : rol[1]}:${estados[rol]}`).join(' ');
    filas.push(`| \`${ruta.metodo}\` | \`${ruta.plantilla}\` | ${permitidos} | ${resultado} |`);
  }

  if (SALIDA) {
    const roles = ROLES.map((r) => `\`${r}\``).join(', ');
    fs.writeFileSync(
      path.join(SALIDA, 'MATRIZ_ROLES.md'),
      [
        '# Matriz de roles por endpoint',
        '',
        'Generada por `Backend/test/integracion-bk1/matriz-roles.ts`: cada ruta se llama sin token, con un JWT inválido, con el JWT de un usuario que no existe y con un JWT válido de cada rol. La columna «Roles permitidos» sale de `@Roles`; el resultado muestra el estado HTTP que obtuvo cada rol con ids inexistentes y cuerpo vacío (403 = sin permiso; 400 o 404 = la autorización pasó y la petición no era válida).',
        '',
        `Roles: ${roles}. En «Resultado», cada par es la inicial del rol y el estado: AD, RE, DI, OP y DE.`,
        '',
        '| Método | Ruta | Roles permitidos | Resultado |',
        '| --- | --- | --- | --- |',
        ...filas,
        '',
      ].join('\n'),
    );
  }

  console.log(`${rutas.length - OMITIR.size} rutas, ${llamadas} llamadas.`);
  for (const aviso of avisos) console.log(`AVISO ${aviso}`);
  for (const fallo of fallos) console.log(`FALLA ${fallo}`);
  console.log(fallos.length ? `${fallos.length} incumplimiento(s).` : 'Cada ruta respeta su autenticación y sus roles.');

  await dueno.$disconnect();
  await app.close();
  process.exitCode = fallos.length ? 1 : 0;
}

principal().catch((error) => {
  console.error(error);
  process.exit(1);
});
