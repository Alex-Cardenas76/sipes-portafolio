import 'reflect-metadata';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const URL_DUENO = process.env.SIPES_TEST_URL_DUENO;
const URL_APP = process.env.SIPES_TEST_URL_APP;
if (!URL_DUENO || !URL_APP) {
  throw new Error('Defina SIPES_TEST_URL_DUENO y SIPES_TEST_URL_APP apuntando a una base desechable.');
}
process.env.DATABASE_URL = URL_APP;
process.env.JWT_SECRET = 'secreto-solo-para-pruebas';

const RAIZ = path.resolve(__dirname, '../../src');
const SALIDA = process.env.SIPES_CONTRATO_SALIDA ?? path.join(os.tmpdir(), 'sipes-contrato-bk1');
const cargar = (ruta: string) => require(path.join(RAIZ, ruta));

interface Ejemplo {
  id: string;
  metodo: string;
  plantilla: string;
  ruta: string;
  token: string | null;
  solicitud: unknown;
  estado: number;
  respuesta: unknown;
}

const ejemplos: Ejemplo[] = [];
let app: any;
let base = '';

async function llamar(
  id: string,
  metodo: string,
  plantilla: string,
  ruta: string,
  opciones: { token?: string | null; cuerpo?: unknown; esperado: number },
): Promise<any> {
  const cabeceras: Record<string, string> = {};
  if (opciones.cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  if (opciones.token) cabeceras.Authorization = `Bearer ${opciones.token}`;

  const respuesta = await fetch(base + ruta, {
    method: metodo,
    headers: cabeceras,
    body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
  });
  const texto = await respuesta.text();
  const cuerpo = texto ? JSON.parse(texto) : null;

  if (respuesta.status !== opciones.esperado) {
    throw new Error(`${id}: se esperaba ${opciones.esperado} y se obtuvo ${respuesta.status}: ${texto.slice(0, 400)}`);
  }
  ejemplos.push({
    id,
    metodo,
    plantilla,
    ruta,
    token: opciones.token ? 'JWT' : null,
    solicitud: opciones.cuerpo ?? null,
    estado: respuesta.status,
    respuesta: cuerpo,
  });
  console.log(`${respuesta.status} ${metodo} ${ruta}  [${id}]`);
  return cuerpo;
}

async function principal() {
  const { PrismaModule } = cargar('core/prisma/prisma.module');
  const { PrismaExceptionFilter } = cargar('core/filters/prisma-exception.filter');
  const { OcultarCamposInternosInterceptor } = cargar('core/interceptors/ocultar-campos-internos.interceptor');
  const { AuthModule } = cargar('modules/1-nucleo-comercial/auth/auth.module');
  const { ClienteModule } = cargar('modules/1-nucleo-comercial/clientes/cliente.module');
  const { CatalogoModule } = cargar('modules/1-nucleo-comercial/catalogos/catalogo.module');
  const { PedidoModule } = cargar('modules/1-nucleo-comercial/pedidos/pedido.module');
  const { BloqueModule } = cargar('modules/1-nucleo-comercial/bloques/bloque.module');

  const modulo = await Test.createTestingModule({
    imports: [
      ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1000 }]),
      PrismaModule,
      AuthModule,
      ClienteModule,
      CatalogoModule,
      PedidoModule,
      BloqueModule,
    ],
    providers: [
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      { provide: APP_INTERCEPTOR, useClass: OcultarCamposInternosInterceptor },
    ],
  }).compile();

  app = modulo.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  await app.listen(0);
  base = (await app.getUrl()).replace('[::1]', 'localhost');

  const dueno = new PrismaClient({ datasourceUrl: URL_DUENO });
  const hashAdmin = await bcrypt.hash('Admin12345', 10);
  await dueno.$executeRaw`INSERT INTO "Usuario"(id,nombre,email,"passwordHash",rol,"actualizadoEn") VALUES ('usr_admin_semilla','Administración','admin@sublitex.com',${hashAdmin},'ADMINISTRADOR'::"RolUsuario",CURRENT_TIMESTAMP)`;

  console.log('--- Auth');
  const jwt: Record<string, string> = {};
  await llamar('auth.login.invalido', 'POST', '/api/auth/login', '/api/auth/login', {
    cuerpo: { email: 'admin@sublitex.com', password: 'incorrecta' },
    esperado: 401,
  });
  const login = await llamar('auth.login', 'POST', '/api/auth/login', '/api/auth/login', {
    cuerpo: { email: 'admin@sublitex.com', password: 'Admin12345' },
    esperado: 201,
  });
  jwt.adm = login.accessToken;
  const usuarios: Record<string, any> = {};
  const firmador = app.get(JwtService, { strict: false });
  for (const [clave, nombre, rol] of [
    ['rec', 'Ana Torres', 'RECEPCIONISTA'],
    ['dis', 'Luis Rojas', 'DISENO'],
    ['ope', 'Marta Vega', 'OPERARIO_PRODUCCION'],
    ['des', 'Carlos Paz', 'DESPACHO'],
  ]) {
    usuarios[clave] = await llamar(clave === 'rec' ? 'auth.register' : `auth.register.${clave}`, 'POST', '/api/auth/register', '/api/auth/register', {
      token: jwt.adm,
      cuerpo: { email: `${clave}@sublitex.com`, password: 'Clave12345', nombre, rol },
      esperado: 201,
    });
    jwt[clave] = firmador.sign({ sub: usuarios[clave].id, email: usuarios[clave].email, rol });
  }
  await llamar('auth.register.sinPermiso', 'POST', '/api/auth/register', '/api/auth/register', {
    token: jwt.rec,
    cuerpo: { email: 'otro@sublitex.com', password: 'Clave12345', nombre: 'Otro', rol: 'DISENO' },
    esperado: 403,
  });
  await llamar('auth.register.campoDesconocido', 'POST', '/api/auth/register', '/api/auth/register', {
    token: jwt.adm,
    cuerpo: { email: 'otro@sublitex.com', password: 'Clave12345', nombre: 'Otro', rol: 'DISENO', usuarioId: 'x' },
    esperado: 400,
  });
  await llamar('auth.me.sinToken', 'GET', '/api/auth/me', '/api/auth/me', { esperado: 401 });
  await llamar('auth.me', 'GET', '/api/auth/me', '/api/auth/me', { token: jwt.rec, esperado: 200 });
  const disenadores = await llamar('auth.disenadores', 'GET', '/api/auth/disenadores', '/api/auth/disenadores', { token: jwt.rec, esperado: 200 });
  if (!Array.isArray(disenadores) || disenadores.some((usuario: any) => Object.keys(usuario).sort().join(',') !== 'activo,id,nombre,rol')) {
    throw new Error('auth.disenadores: la respuesta debe contener únicamente id, nombre, rol y activo');
  }
  if (disenadores.some((usuario: any) => usuario.rol !== 'DISENO')) {
    throw new Error('auth.disenadores: todos los usuarios del listado deben tener el rol DISENO');
  }
  await llamar('auth.disenadores.admin', 'GET', '/api/auth/disenadores', '/api/auth/disenadores', { token: jwt.adm, esperado: 200 });
  await llamar('auth.disenadores.sinPermiso', 'GET', '/api/auth/disenadores', '/api/auth/disenadores', { token: jwt.dis, esperado: 403 });
  await llamar('auth.listar', 'GET', '/api/auth', '/api/auth?rol=RECEPCIONISTA', { token: jwt.adm, esperado: 200 });
  await llamar('auth.obtener', 'GET', '/api/auth/:id', `/api/auth/${usuarios.dis.id}`, { token: jwt.adm, esperado: 200 });
  await llamar('auth.obtener.otroUsuario', 'GET', '/api/auth/:id', `/api/auth/${usuarios.dis.id}`, { token: jwt.rec, esperado: 403 });
  await llamar('auth.actualizar', 'PATCH', '/api/auth/:id', `/api/auth/${usuarios.dis.id}`, {
    token: jwt.adm,
    cuerpo: { nombre: 'Luis Rojas Díaz' },
    esperado: 200,
  });
  await llamar('auth.password', 'PATCH', '/api/auth/:id/password', `/api/auth/${usuarios.rec.id}/password`, {
    token: jwt.rec,
    cuerpo: { currentPassword: 'Clave12345', newPassword: 'NuevaClave456' },
    esperado: 200,
  });
  await llamar('auth.password.sesionAnterior', 'GET', '/api/auth/me', '/api/auth/me', { token: jwt.rec, esperado: 401 });
  const sesionNueva = await llamar('auth.login.claveNueva', 'POST', '/api/auth/login', '/api/auth/login', {
    cuerpo: { email: usuarios.rec.email, password: 'NuevaClave456' },
    esperado: 201,
  });
  jwt.rec = sesionNueva.accessToken;
  const descartable = await fetch(base + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt.adm}` },
    body: JSON.stringify({ email: 'temporal@sublitex.com', password: 'Clave12345', nombre: 'Temporal', rol: 'DESPACHO' }),
  });
  const idTemporal = (await descartable.json()).id;
  await llamar('auth.desactivar.sinPermiso', 'PATCH', '/api/auth/:id/desactivar', `/api/auth/${idTemporal}/desactivar`, { token: jwt.rec, esperado: 403 });
  await llamar('auth.desactivar.inexistente', 'PATCH', '/api/auth/:id/desactivar', '/api/auth/inexistente/desactivar', { token: jwt.adm, esperado: 404 });
  await llamar('auth.desactivar.aSiMismo', 'PATCH', '/api/auth/:id/desactivar', '/api/auth/usr_admin_semilla/desactivar', { token: jwt.adm, esperado: 409 });
  await llamar('auth.desactivar', 'PATCH', '/api/auth/:id/desactivar', `/api/auth/${idTemporal}/desactivar`, { token: jwt.adm, esperado: 200 });
  await llamar('auth.activar', 'PATCH', '/api/auth/:id/activar', `/api/auth/${idTemporal}/activar`, { token: jwt.adm, esperado: 200 });

  console.log('--- Catálogos');
  const tipo = await llamar('catalogos.tipo.crear', 'POST', '/api/catalogos/tipos-producto', '/api/catalogos/tipos-producto', {
    token: jwt.adm,
    cuerpo: { codigo: 'CAMISETA', nombre: 'Camiseta', cantidadCamisetas: 1 },
    esperado: 201,
  });
  await llamar('catalogos.tipo.sinComponentes', 'POST', '/api/catalogos/tipos-producto', '/api/catalogos/tipos-producto', {
    token: jwt.adm,
    cuerpo: { codigo: 'VACIO', nombre: 'Sin componentes' },
    esperado: 400,
  });
  await llamar('catalogos.tipo.duplicado', 'POST', '/api/catalogos/tipos-producto', '/api/catalogos/tipos-producto', {
    token: jwt.adm,
    cuerpo: { codigo: 'CAMISETA', nombre: 'Otra camiseta', cantidadCamisetas: 1 },
    esperado: 409,
  });
  await llamar('catalogos.tipo.sinPermiso', 'POST', '/api/catalogos/tipos-producto', '/api/catalogos/tipos-producto', {
    token: jwt.rec,
    cuerpo: { codigo: 'KIT', nombre: 'Kit', cantidadCamisetas: 1, cantidadShorts: 1 },
    esperado: 403,
  });
  await llamar('catalogos.tipo.listar', 'GET', '/api/catalogos/tipos-producto', '/api/catalogos/tipos-producto', { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.tipo.alias', 'GET', '/api/tipos-producto', '/api/tipos-producto', { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.tipo.actualizar', 'PATCH', '/api/catalogos/tipos-producto/:id', `/api/catalogos/tipos-producto/${tipo.id}`, {
    token: jwt.adm,
    cuerpo: { nombre: 'Camiseta deportiva', orden: 1 },
    esperado: 200,
  });
  const talla = await llamar('catalogos.talla.crear', 'POST', '/api/catalogos/tallas', '/api/catalogos/tallas', {
    token: jwt.adm,
    cuerpo: { tipoProductoId: tipo.id, codigo: 'M', etiqueta: 'Mediana', orden: 3 },
    esperado: 201,
  });
  await llamar('catalogos.talla.listar', 'GET', '/api/catalogos/tallas', `/api/catalogos/tallas?tipoProductoId=${tipo.id}`, { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.talla.actualizar', 'PATCH', '/api/catalogos/tallas/:id', `/api/catalogos/tallas/${talla.id}`, {
    token: jwt.adm,
    cuerpo: { etiqueta: 'M' },
    esperado: 200,
  });
  const atributo = await llamar('catalogos.atributo.crear', 'POST', '/api/catalogos/atributos', '/api/catalogos/atributos', {
    token: jwt.adm,
    cuerpo: { codigo: 'TELA', nombre: 'Tela', obligatorio: true, criticoProduccion: true },
    esperado: 201,
  });
  const valor = await llamar('catalogos.valor.crear', 'POST', '/api/catalogos/atributos/:id/valores', `/api/catalogos/atributos/${atributo.id}/valores`, {
    token: jwt.adm,
    cuerpo: { codigo: 'DRY_FIT', etiqueta: 'Dry Fit' },
    esperado: 201,
  });
  await llamar('catalogos.atributo.listar', 'GET', '/api/catalogos/atributos', '/api/catalogos/atributos', { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.atributo.actualizar', 'PATCH', '/api/catalogos/atributos/:id', `/api/catalogos/atributos/${atributo.id}`, {
    token: jwt.adm,
    cuerpo: { nombre: 'Tela principal' },
    esperado: 200,
  });
  await llamar('catalogos.valor.actualizar', 'PATCH', '/api/catalogos/valores-atributo/:id', `/api/catalogos/valores-atributo/${valor.id}`, {
    token: jwt.adm,
    cuerpo: { etiqueta: 'Dry Fit premium' },
    esperado: 200,
  });
  const ubicacion = await llamar('catalogos.ubicacion.crear', 'POST', '/api/catalogos/ubicaciones', '/api/catalogos/ubicaciones', {
    token: jwt.adm,
    cuerpo: { codigo: 'MANGA_IZQUIERDA', nombre: 'Manga izquierda', orden: 1 },
    esperado: 201,
  });
  await llamar('catalogos.ubicacion.habilitar', 'POST', '/api/catalogos/ubicaciones/:ubicacionId/tipos-producto/:tipoProductoId', `/api/catalogos/ubicaciones/${ubicacion.id}/tipos-producto/${tipo.id}`, {
    token: jwt.adm,
    esperado: 201,
  });
  await llamar('catalogos.ubicacion.listar', 'GET', '/api/catalogos/ubicaciones', '/api/catalogos/ubicaciones', { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.ubicacion.actualizar', 'PATCH', '/api/catalogos/ubicaciones/:id', `/api/catalogos/ubicaciones/${ubicacion.id}`, {
    token: jwt.adm,
    cuerpo: { nombre: 'Manga izquierda (estampado)' },
    esperado: 200,
  });
  await llamar('catalogos.ubicacion.retirar', 'DELETE', '/api/catalogos/ubicaciones/:ubicacionId/tipos-producto/:tipoProductoId', `/api/catalogos/ubicaciones/${ubicacion.id}/tipos-producto/${tipo.id}`, {
    token: jwt.adm,
    esperado: 200,
  });
  await fetch(base + `/api/catalogos/ubicaciones/${ubicacion.id}/tipos-producto/${tipo.id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${jwt.adm}` },
  });
  await llamar('catalogos.tarifa.crear.inicial', 'POST', '/api/catalogos/tarifas', '/api/catalogos/tarifas', {
    token: jwt.adm,
    cuerpo: { tipo: 'PRODUCTO', concepto: 'CAMISETA', valor: 50, vigenteDesde: '2026-01-01T00:00:00.000Z' },
    esperado: 201,
  });
  const tarifa = await llamar('catalogos.tarifa.crear', 'POST', '/api/catalogos/tarifas', '/api/catalogos/tarifas', {
    token: jwt.adm,
    cuerpo: { tipo: 'PRODUCTO', concepto: 'CAMISETA', valor: 60, vigenteDesde: '2026-06-01T00:00:00.000Z', nota: 'Ajuste de temporada' },
    esperado: 201,
  });
  await llamar('catalogos.tarifa.listar', 'GET', '/api/catalogos/tarifas', '/api/catalogos/tarifas?tipo=PRODUCTO', { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.tarifa.vigentes', 'GET', '/api/catalogos/tarifas/vigentes', '/api/catalogos/tarifas/vigentes', { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.tarifa.obtener', 'GET', '/api/catalogos/tarifas/:id', `/api/catalogos/tarifas/${tarifa.id}`, { token: jwt.rec, esperado: 200 });
  await llamar('catalogos.tarifa.actualizar', 'PATCH', '/api/catalogos/tarifas/:id', `/api/catalogos/tarifas/${tarifa.id}`, {
    token: jwt.adm,
    cuerpo: { nota: 'Vigente hasta nuevo aviso' },
    esperado: 200,
  });

  console.log('--- Clientes');
  const colegio = await llamar('clientes.crear', 'POST', '/api/clientes', '/api/clientes', {
    token: jwt.rec,
    cuerpo: {
      tipo: 'COLEGIO',
      tipoDocumento: 'RUC',
      numeroDocumento: '20123456789',
      nombreFacturacion: 'Colegio San Agustin S.A.C.',
      nombreComercial: 'San Agustin',
      direccion: 'Av. Los Olivos 123',
      distrito: 'San Isidro',
      provincia: 'Lima',
      departamento: 'Lima',
      contactos: [
        { nombreCompleto: 'María Quispe', cargo: 'Directora', telefono: '999111222', esPrincipal: true },
        { nombreCompleto: 'David Pérez', cargo: 'Delegado', email: 'david.perez@correo.com', tipoDocumento: 'DNI', numeroDocumento: '45678912' },
      ],
    },
    esperado: 201,
  });
  const particular = await llamar('clientes.crear.particular', 'POST', '/api/clientes', '/api/clientes', {
    token: jwt.rec,
    cuerpo: { tipo: 'PARTICULAR', tipoDocumento: 'DNI', numeroDocumento: '12345678', nombreFacturacion: 'Juan Pérez', telefono: '999000111' },
    esperado: 201,
  });
  await llamar('clientes.crear.clubConDni', 'POST', '/api/clientes', '/api/clientes', {
    token: jwt.rec,
    cuerpo: { tipo: 'CLUB', tipoDocumento: 'DNI', numeroDocumento: '87654321', nombreFacturacion: 'Club Atlético', contactos: [{ nombreCompleto: 'Tesorero', telefono: '999', esPrincipal: true }] },
    esperado: 400,
  });
  await llamar('clientes.crear.duplicado', 'POST', '/api/clientes', '/api/clientes', {
    token: jwt.rec,
    cuerpo: { tipo: 'EMPRESA', tipoDocumento: 'RUC', numeroDocumento: '20123456789', nombreFacturacion: 'Otra empresa', contactos: [{ nombreCompleto: 'X', telefono: '1', esPrincipal: true }] },
    esperado: 409,
  });
  await llamar('clientes.listar', 'GET', '/api/clientes', '/api/clientes?q=agustin', { token: jwt.rec, esperado: 200 });
  const delegado = colegio.contactos.find((c: any) => !c.esPrincipal);
  const nuevoContacto = await llamar('clientes.contacto.agregar', 'POST', '/api/clientes/:id/contactos', `/api/clientes/${colegio.id}/contactos`, {
    token: jwt.rec,
    cuerpo: { nombreCompleto: 'Rosa Medina', cargo: 'Tesorera', telefono: '999333444', esRepresentanteLegal: true },
    esperado: 201,
  });
  await llamar('clientes.contacto.actualizar', 'PATCH', '/api/clientes/:id/contactos/:contactoId', `/api/clientes/${colegio.id}/contactos/${delegado.id}`, {
    token: jwt.rec,
    cuerpo: { esPrincipal: true },
    esperado: 200,
  });
  await llamar('clientes.contacto.verificar', 'POST', '/api/clientes/:id/contactos/:contactoId/verificar-representacion', `/api/clientes/${colegio.id}/contactos/${nuevoContacto.id}/verificar-representacion`, {
    token: jwt.adm,
    esperado: 201,
  });
  await llamar('clientes.contacto.verificar.noRepresentante', 'POST', '/api/clientes/:id/contactos/:contactoId/verificar-representacion', `/api/clientes/${colegio.id}/contactos/${colegio.contactos[0].id}/verificar-representacion`, {
    token: jwt.adm,
    esperado: 400,
  });
  await llamar('clientes.actualizar', 'PATCH', '/api/clientes/:id', `/api/clientes/${colegio.id}`, {
    token: jwt.rec,
    cuerpo: { observaciones: 'Cliente recurrente desde 2024' },
    esperado: 200,
  });

  console.log('--- Pedidos');
  const principalColegio = (await (await fetch(base + `/api/clientes/${colegio.id}`, { headers: { Authorization: `Bearer ${jwt.rec}` } })).json()).contactos.find((c: any) => c.esPrincipal);
  const pedido = await llamar('pedidos.crear', 'POST', '/api/pedidos', '/api/pedidos', {
    token: jwt.rec,
    cuerpo: { clienteId: colegio.id, contactoClienteId: principalColegio.id, fechaCompromiso: '2099-12-15', observaciones: 'Entrega prioritaria para el desfile' },
    esperado: 201,
  });
  await llamar('pedidos.crear.contactoAjeno', 'POST', '/api/pedidos', '/api/pedidos', {
    token: jwt.rec,
    cuerpo: { clienteId: colegio.id, contactoClienteId: particular.contactos[0].id },
    esperado: 400,
  });
  await llamar('pedidos.crear.adminSinResponsable', 'POST', '/api/pedidos', '/api/pedidos', {
    token: jwt.adm,
    cuerpo: { clienteId: colegio.id },
    esperado: 400,
  });
  await llamar('pedidos.listar', 'GET', '/api/pedidos', '/api/pedidos?estado=BORRADOR&q=SUB', { token: jwt.rec, esperado: 200 });
  await llamar('pedidos.obtener', 'GET', '/api/pedidos/:id', `/api/pedidos/${pedido.id}`, { token: jwt.rec, esperado: 200 });
  await llamar('pedidos.obtener.inexistente', 'GET', '/api/pedidos/:id', '/api/pedidos/no-existe', { token: jwt.rec, esperado: 404 });
  await llamar('pedidos.actualizar', 'PATCH', '/api/pedidos/:id', `/api/pedidos/${pedido.id}`, {
    token: jwt.rec,
    cuerpo: { fechaCompromiso: '2099-12-31', observaciones: 'Entrega prioritaria, confirmada con el cliente' },
    esperado: 200,
  });
  await llamar('pedidos.estado.sinPermiso', 'PATCH', '/api/pedidos/:id/estado', `/api/pedidos/${pedido.id}/estado`, {
    token: jwt.dis,
    cuerpo: { estado: 'EN_CONFIGURACION' },
    esperado: 403,
  });
  await llamar('pedidos.estado.saltoInvalido', 'PATCH', '/api/pedidos/:id/estado', `/api/pedidos/${pedido.id}/estado`, {
    token: jwt.rec,
    cuerpo: { estado: 'EN_REVISION' },
    esperado: 400,
  });
  await llamar('pedidos.estado', 'PATCH', '/api/pedidos/:id/estado', `/api/pedidos/${pedido.id}/estado`, {
    token: jwt.rec,
    cuerpo: { estado: 'EN_CONFIGURACION' },
    esperado: 200,
  });
  await llamar('pedidos.estado.recoleccion', 'PATCH', '/api/pedidos/:id/estado', `/api/pedidos/${pedido.id}/estado`, {
    token: jwt.rec,
    cuerpo: { estado: 'EN_RECOLECCION' },
    esperado: 200,
  });
  await llamar('pedidos.entregar.rolIncorrecto', 'POST', '/api/pedidos/:id/entregar', `/api/pedidos/${pedido.id}/entregar`, { token: jwt.dis, esperado: 403 });
  await llamar('pedidos.entregar.estadoIncorrecto', 'POST', '/api/pedidos/:id/entregar', `/api/pedidos/${pedido.id}/entregar`, { token: jwt.des, esperado: 400 });
  const aCancelar = await llamar('pedidos.crear.particular', 'POST', '/api/pedidos', '/api/pedidos', {
    token: jwt.rec,
    cuerpo: { clienteId: particular.id },
    esperado: 201,
  });
  await llamar('pedidos.cancelar', 'POST', '/api/pedidos/:id/cancelar', `/api/pedidos/${aCancelar.id}/cancelar`, {
    token: jwt.rec,
    cuerpo: { motivo: 'El cliente desistió del pedido' },
    esperado: 201,
  });
  await llamar('pedidos.actualizar.terminal', 'PATCH', '/api/pedidos/:id', `/api/pedidos/${aCancelar.id}`, {
    token: jwt.rec,
    cuerpo: { observaciones: 'Intento de cambio' },
    esperado: 409,
  });
  await llamar('clientes.obtener', 'GET', '/api/clientes/:id', `/api/clientes/${colegio.id}`, { token: jwt.rec, esperado: 200 });
  await llamar('clientes.desactivar.sinPermiso', 'PATCH', '/api/clientes/:id/desactivar', `/api/clientes/${colegio.id}/desactivar`, { token: jwt.rec, esperado: 403 });
  const sinPedidos = await (await fetch(base + '/api/clientes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt.rec}` },
    body: JSON.stringify({ tipo: 'EMPRESA', tipoDocumento: 'RUC', numeroDocumento: '20999888777', nombreFacturacion: 'Empresa temporal', contactos: [{ nombreCompleto: 'Pedro', telefono: '999', esPrincipal: true }] }),
  })).json();
  await llamar('clientes.desactivar', 'PATCH', '/api/clientes/:id/desactivar', `/api/clientes/${sinPedidos.id}/desactivar`, { token: jwt.adm, esperado: 200 });
  await llamar('clientes.desactivar.inexistente', 'PATCH', '/api/clientes/:id/desactivar', '/api/clientes/inexistente/desactivar', { token: jwt.adm, esperado: 404 });
  await llamar('pedidos.crear.clienteInactivo', 'POST', '/api/pedidos', '/api/pedidos', { token: jwt.rec, cuerpo: { clienteId: sinPedidos.id }, esperado: 400 });
  await llamar('clientes.listar.inactivos', 'GET', '/api/clientes', '/api/clientes?incluirInactivos=true', { token: jwt.rec, esperado: 200 });
  await llamar('clientes.activar', 'PATCH', '/api/clientes/:id/activar', `/api/clientes/${sinPedidos.id}/activar`, { token: jwt.adm, esperado: 200 });

  console.log('--- Bloques');
  await dueno.$executeRaw`INSERT INTO "Diseno"(id,"pedidoId",nombre,"tipoJugador","creadoPorId","actualizadoEn") VALUES ('dis_pri',${pedido.id},'Principal','JUGADOR'::"TipoJugador",${usuarios.rec.id},CURRENT_TIMESTAMP)`;
  await dueno.$executeRaw`INSERT INTO "ConfiguracionDiseno"(id,"disenoId","actualizadoEn") VALUES ('cfg_pri','dis_pri',CURRENT_TIMESTAMP)`;
  await dueno.$executeRaw`INSERT INTO "ValorConfiguracionDiseno"(id,"configuracionDisenoId","atributoId","valorAtributoId") VALUES ('vc1','cfg_pri',${atributo.id},${valor.id})`;
  await dueno.$executeRaw`INSERT INTO "DisenoTipoProducto"("disenoId","tipoProductoId") VALUES ('dis_pri',${tipo.id})`;
  await dueno.$executeRaw`INSERT INTO "ColorPedido"(id,"pedidoId",nombre,"codigoHex","cmykC","cmykM","cmykY","cmykK") VALUES ('col_azul',${pedido.id},'Azul marino','#003366',100,80,30,20)`;
  await dueno.$executeRaw`INSERT INTO "DisenoVersion"(id,"disenoId",numero,"imagenUrl","creadoPorId") VALUES ('dv_pri','dis_pri',1,'https://storage.sublitex.pe/previews/principal-v1.png',${usuarios.rec.id})`;
  await dueno.$executeRaw`INSERT INTO "DisenoVersionColor"(id,"disenoVersionId","colorPedidoId",rol,orden) VALUES ('dvc1','dv_pri','col_azul','BASE'::"RolColorDiseno",1)`;
  await dueno.$executeRaw`UPDATE "DisenoVersion" SET estado='PROPUESTO'::"EstadoDisenoVersion","propuestoPorId"=${usuarios.rec.id},"propuestoEn"=CURRENT_TIMESTAMP WHERE id='dv_pri'`;
  await dueno.$executeRaw`UPDATE "DisenoVersion" SET estado='APROBADO'::"EstadoDisenoVersion","aprobadoPorId"=${usuarios.rec.id},"aprobadoEn"=CURRENT_TIMESTAMP,"canalAprobacion"='WHATSAPP'::"CanalAprobacion" WHERE id='dv_pri'`;
  await dueno.$executeRaw`UPDATE "Diseno" SET "versionAprobadaId"='dv_pri' WHERE id='dis_pri'`;
  await dueno.$executeRaw`INSERT INTO "Atributo"(id,codigo,nombre) VALUES ('atr_corte','CORTE','Corte') ON CONFLICT (codigo) DO NOTHING`;
  await dueno.$executeRaw`INSERT INTO "ValorAtributo"(id,"atributoId",codigo,etiqueta) SELECT 'val_recto', id, 'RECTO', 'Recto' FROM "Atributo" WHERE codigo = 'CORTE' ON CONFLICT ("atributoId", codigo) DO NOTHING`;
  await dueno.$executeRaw`INSERT INTO "Grupo"(id,"pedidoId",nombre,"tipoProductoId","cantidadContratada","corteValorId") SELECT 'gru_1',${pedido.id},'Jugadores',${tipo.id},12,v.id FROM "ValorAtributo" v JOIN "Atributo" a ON a.id = v."atributoId" WHERE a.codigo = 'CORTE' AND v.codigo = 'RECTO'`;
  await dueno.$executeRaw`INSERT INTO "Participante"(id,"grupoId","nombrePersona","actualizadoEn") VALUES ('par_1','gru_1','Jugador uno',CURRENT_TIMESTAMP),('par_2','gru_1','Jugador dos',CURRENT_TIMESTAMP)`;
  await dueno.$executeRaw`INSERT INTO "Prenda"(id,"participanteId","grupoId","tipoProductoId","tallaId","disenoId","nombreEnPrenda",numero,"actualizadoEn") VALUES ('pre_1','par_1','gru_1',${tipo.id},${talla.id},'dis_pri','UNO','10',CURRENT_TIMESTAMP),('pre_2','par_2','gru_1',${tipo.id},${talla.id},'dis_pri','DOS','11',CURRENT_TIMESTAMP)`;

  await dueno.$executeRaw`INSERT INTO "Participante"(id,"grupoId","nombrePersona","actualizadoEn") SELECT 'par_' || n, 'gru_1', 'Relleno ' || n, CURRENT_TIMESTAMP FROM generate_series(3, 12) AS n`;
  await dueno.$executeRaw`INSERT INTO "Prenda"(id,"participanteId","grupoId","tipoProductoId","tallaId","disenoId","nombreEnPrenda",numero,"actualizadoEn") SELECT 'pre_' || n, 'par_' || n, 'gru_1', ${tipo.id}, ${talla.id}, 'dis_pri', 'RELLENO', n::text, CURRENT_TIMESTAMP FROM generate_series(3, 12) AS n`;

  await llamar('bloques.listar', 'GET', '/api/pedidos/:id/bloques', `/api/pedidos/${pedido.id}/bloques`, { token: jwt.rec, esperado: 200 });
  await llamar('bloques.cerrar.comercial', 'POST', '/api/pedidos/:id/bloques/:tipo/cerrar', `/api/pedidos/${pedido.id}/bloques/COMERCIAL/cerrar`, { token: jwt.rec, cuerpo: {}, esperado: 400 });
  await llamar('bloques.cerrar.sinPermiso', 'POST', '/api/pedidos/:id/bloques/:tipo/cerrar', `/api/pedidos/${pedido.id}/bloques/DISENO/cerrar`, { token: jwt.dis, cuerpo: {}, esperado: 403 });
  await llamar('bloques.cerrar.diseno', 'POST', '/api/pedidos/:id/bloques/:tipo/cerrar', `/api/pedidos/${pedido.id}/bloques/DISENO/cerrar`, { token: jwt.rec, cuerpo: { motivo: 'Diseño aprobado por el cliente' }, esperado: 201 });
  await llamar('bloques.cerrar.yaCerrado', 'POST', '/api/pedidos/:id/bloques/:tipo/cerrar', `/api/pedidos/${pedido.id}/bloques/DISENO/cerrar`, { token: jwt.rec, cuerpo: {}, esperado: 409 });
  await llamar('bloques.cerrar.lista', 'POST', '/api/pedidos/:id/bloques/:tipo/cerrar', `/api/pedidos/${pedido.id}/bloques/LISTA/cerrar`, { token: jwt.rec, cuerpo: {}, esperado: 201 });
  await llamar('pedidos.estado.revision', 'PATCH', '/api/pedidos/:id/estado', `/api/pedidos/${pedido.id}/estado`, { token: jwt.rec, cuerpo: { estado: 'EN_REVISION' }, esperado: 200 });
  await llamar('pedidos.estado.sinProforma', 'PATCH', '/api/pedidos/:id/estado', `/api/pedidos/${pedido.id}/estado`, { token: jwt.rec, cuerpo: { estado: 'EN_DISENO' }, esperado: 400 });
  await llamar('bloques.reabrir', 'POST', '/api/pedidos/:id/bloques/:tipo/reabrir', `/api/pedidos/${pedido.id}/bloques/LISTA/reabrir`, { token: jwt.rec, cuerpo: { motivoReapertura: 'El cliente corrige tallas de dos jugadores' }, esperado: 201 });
  await llamar('bloques.reabrir.sinMotivo', 'POST', '/api/pedidos/:id/bloques/:tipo/reabrir', `/api/pedidos/${pedido.id}/bloques/DISENO/reabrir`, { token: jwt.rec, cuerpo: { motivoReapertura: 'x' }, esperado: 400 });
  await dueno.$executeRaw`UPDATE "Prenda" SET numero = '7' WHERE id = 'pre_1'`;
  await dueno.$executeRaw`UPDATE "BloquePedido" SET "requiereAcuseDiseno" = TRUE WHERE "pedidoId" = ${pedido.id} AND tipo = 'LISTA'`;
  await llamar('bloques.cerrar.lista.v2', 'POST', '/api/pedidos/:id/bloques/:tipo/cerrar', `/api/pedidos/${pedido.id}/bloques/LISTA/cerrar`, { token: jwt.rec, cuerpo: { motivo: 'Tallas corregidas' }, esperado: 201 });
  const pendientes = await llamar('bloques.pendientes', 'GET', '/api/pedidos/:id/bloques/versiones-pendientes-acuse', `/api/pedidos/${pedido.id}/bloques/versiones-pendientes-acuse`, { token: jwt.dis, esperado: 200 });
  await llamar('bloques.acusar.sinArea', 'PATCH', '/api/pedidos/:id/bloques/versiones/:versionId/acusar', `/api/pedidos/${pedido.id}/bloques/versiones/${pendientes.versiones[0].id}/acusar`, { token: jwt.adm, cuerpo: {}, esperado: 400 });
  await llamar('bloques.acusar', 'PATCH', '/api/pedidos/:id/bloques/versiones/:versionId/acusar', `/api/pedidos/${pedido.id}/bloques/versiones/${pendientes.versiones[0].id}/acusar`, { token: jwt.dis, cuerpo: {}, esperado: 200 });
  await llamar('bloques.acusar.repetido', 'PATCH', '/api/pedidos/:id/bloques/versiones/:versionId/acusar', `/api/pedidos/${pedido.id}/bloques/versiones/${pendientes.versiones[0].id}/acusar`, { token: jwt.dis, cuerpo: {}, esperado: 200 });
  await llamar('bloques.comparar', 'GET', '/api/pedidos/:id/bloques/:tipo/comparar', `/api/pedidos/${pedido.id}/bloques/LISTA/comparar?desde=1&hasta=2`, { token: jwt.rec, esperado: 200 });
  await llamar('bloques.comparar.inexistente', 'GET', '/api/pedidos/:id/bloques/:tipo/comparar', `/api/pedidos/${pedido.id}/bloques/LISTA/comparar?desde=1&hasta=9`, { token: jwt.rec, esperado: 404 });
  await llamar('bloques.listar.final', 'GET', '/api/pedidos/:id/bloques', `/api/pedidos/${pedido.id}/bloques`, { token: jwt.rec, esperado: 200 });

  fs.mkdirSync(SALIDA, { recursive: true });
  fs.writeFileSync(path.join(SALIDA, 'ejemplos.json'), JSON.stringify(ejemplos, null, 2) + '\n', 'utf8');

  const configuracion = new DocumentBuilder()
    .setTitle('SIPES API — BK1')
    .setDescription('Auth, Clientes, Catálogos, Pedidos y Bloques')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const documento = SwaggerModule.createDocument(app, configuracion);
  fs.writeFileSync(path.join(SALIDA, 'openapi-bk1.json'), JSON.stringify(documento, null, 2) + '\n', 'utf8');

  console.log(`\n${ejemplos.length} llamadas HTTP registradas en ${SALIDA}`);
  await app.close();
  await dueno.$disconnect();
  process.exit(0);
}

principal().catch(async (error) => {
  console.error('ERROR', error);
  try {
    await app?.close();
  } catch {}
  process.exit(1);
});
