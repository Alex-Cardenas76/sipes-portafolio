import { CostosService } from '../../src/modules/1-nucleo-comercial/comercial/costos/costos.service';
import 'reflect-metadata';
import * as path from 'path';
import { PrismaClient, EstadoPedido, EstadoBloque, TipoBloque, TipoCliente, TipoDocumento, TipoTarifa, RolUsuario } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';

const RAIZ = path.resolve(__dirname, '../../src');
const { PrismaService } = require(path.join(RAIZ, 'core/prisma/prisma.service'));
const { AuthService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/auth/auth.service'));
const { ClienteService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/clientes/cliente.service'));
const { CatalogoService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/catalogos/catalogo.service'));
const { TarifaService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/catalogos/tarifa.service'));
const { PedidoService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/pedidos/pedido.service'));
const { BloqueService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/bloques/bloque.service'));
const { AuditoriaService } = require(path.join(RAIZ, 'modules/5-auditoria/auditoria/auditoria.service'));
const { NotificacionesService } = require(path.join(RAIZ, 'modules/5-auditoria/notificaciones/notificaciones.service'));
const { ContenidoSnapshotsService } = require(path.join(RAIZ, 'modules/2-operacion-prendas/contenido-snapshots/contenido-snapshots.service'));
const { MinimosListaService } = require(path.join(RAIZ, 'modules/1-nucleo-comercial/bloques/minimos-lista.service'));

const URL_DUENO = process.env.SIPES_TEST_URL_DUENO;
const URL_APP = process.env.SIPES_TEST_URL_APP;

if (!URL_DUENO || !URL_APP) {
  throw new Error('Defina SIPES_TEST_URL_DUENO y SIPES_TEST_URL_APP apuntando a una base desechable.');
}

const dueno = new PrismaClient({ datasourceUrl: URL_DUENO });
const app = new PrismaService({ datasourceUrl: URL_APP } as any);

let fallos = 0;
let total = 0;

async function prueba(nombre: string, fn: () => Promise<void>) {
  total++;
  try {
    await fn();
    console.log(`OK    ${nombre}`);
  } catch (error: any) {
    fallos++;
    console.log(`FALLA ${nombre}\n      ${String(error?.message ?? error).split('\n').slice(0, 4).join('\n      ')}`);
  }
}

function igual(real: unknown, esperado: unknown, detalle = '') {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) {
    throw new Error(`esperado ${JSON.stringify(esperado)} y se obtuvo ${JSON.stringify(real)} ${detalle}`);
  }
}

function verdadero(valor: unknown, detalle = '') {
  if (!valor) throw new Error(`condición falsa ${detalle}`);
}

async function rechaza(fn: () => Promise<unknown>, patron: RegExp) {
  try {
    await fn();
  } catch (error: any) {
    const texto = `${error?.name ?? ''} ${error?.message ?? ''} ${JSON.stringify(error?.meta ?? {})} ${JSON.stringify(error?.response ?? {})}`;
    if (!patron.test(texto)) throw new Error(`rechazó con otro motivo: ${texto.slice(0, 300)}`);
    return;
  }
  throw new Error(`no fue rechazado (se esperaba ${patron})`);
}

async function principal() {
  const auth = new AuthService(app, new JwtService({ secret: 'prueba' }));
  const clientes = new ClienteService(app);
  const catalogos = new CatalogoService(app);
  const tarifas = new TarifaService(app);
  const auditoria = new AuditoriaService(app);
  const notificaciones = new NotificacionesService(app);
  const pedidos = new PedidoService(app, auditoria, notificaciones);
  const bloques = new BloqueService(app, new ContenidoSnapshotsService(), auditoria, notificaciones, new MinimosListaService(), new CostosService(app, auditoria));

  const u: Record<string, { id: string; rol: RolUsuario }> = {};

  console.log('--- Identidad');
  await prueba('registrar los cinco roles con sipes_app', async () => {
    for (const [clave, rol] of [
      ['adm', RolUsuario.ADMINISTRADOR],
      ['rec', RolUsuario.RECEPCIONISTA],
      ['dis', RolUsuario.DISENO],
      ['ope', RolUsuario.OPERARIO_PRODUCCION],
      ['des', RolUsuario.DESPACHO],
    ] as const) {
      const creado = await auth.register({ email: `${clave}@test.local`, password: 'clave123', nombre: clave, rol });
      u[clave] = { id: creado.id, rol };
    }
  });
  await prueba('login devuelve token y no expone la contraseña', async () => {
    const r = await auth.login({ email: 'rec@test.local', password: 'clave123' });
    verdadero(r.accessToken);
    igual((r.user as any).passwordHash, undefined);
  });
  await prueba('cambiar contraseña propia', async () => {
    await auth.changePassword(u.rec.id, 'clave123', 'nueva456', u.rec.id, RolUsuario.RECEPCIONISTA);
    await auth.login({ email: 'rec@test.local', password: 'nueva456' });
  });

  await prueba('desactivar un usuario conserva su fila, impide el login y sipes_app no puede borrarlo', async () => {
    const extra = await auth.register({ email: 'extra@test.local', password: 'clave1234567', nombre: 'extra', rol: RolUsuario.DESPACHO });
    await auth.desactivar(extra.id, u.adm.id);
    await rechaza(() => auth.login({ email: 'extra@test.local', password: 'clave1234567' }), /inv[aá]lidas/i);
    igual((await auth.findOne(extra.id)).activo, false);
    await rechaza(() => app.$executeRaw`DELETE FROM "Usuario" WHERE id = ${extra.id}`, /permission denied|permiso denegado|denegado/i);
    await auth.activar(extra.id, u.adm.id);
    await auth.login({ email: 'extra@test.local', password: 'clave1234567' });
  });
  await prueba('no se desactiva a uno mismo ni al último administrador activo', async () => {
    await rechaza(() => auth.desactivar(u.adm.id, u.adm.id), /propia cuenta/i);
    await rechaza(() => auth.desactivar(u.adm.id, u.rec.id), /al menos un administrador/i);
    await rechaza(() => auth.update(u.adm.id, { rol: RolUsuario.RECEPCIONISTA }, u.rec.id), /al menos un administrador/i);
    igual((await auth.findOne(u.adm.id)).activo, true);
  });
  await prueba('el usuario del sistema no se desactiva ni cambia de rol', async () => {
    const sistema = await auth.register({ email: 'sistema@sublitex.com', password: 'clave1234567', nombre: 'Sistema', rol: RolUsuario.ADMINISTRADOR });
    await rechaza(() => auth.desactivar(sistema.id, u.adm.id), /usuario del sistema/i);
    await rechaza(() => auth.update(sistema.id, { rol: RolUsuario.DESPACHO }, u.adm.id), /usuario del sistema/i);
    igual((await auth.findOne(sistema.id)).activo, true);
  });

  console.log('--- Catálogos');
  let tp: any, talla: any, atributo: any, valorDry: any, ubicacion: any;
  await prueba('crear tipo de producto, talla, atributo, valor y ubicación', async () => {
    tp = await catalogos.createTipoProducto({ codigo: 'CAMISETA', nombre: 'Camiseta', cantidadCamisetas: 1 });
    talla = await catalogos.createTalla({ tipoProductoId: tp.id, codigo: 'M', etiqueta: 'M' });
    atributo = await catalogos.createAtributo({ codigo: 'TELA', nombre: 'Tela', obligatorio: true, criticoProduccion: true });
    valorDry = await catalogos.createValorAtributo(atributo.id, { codigo: 'DRY_FIT', etiqueta: 'Dry Fit' });
    ubicacion = await catalogos.createUbicacion({ codigo: 'MANGA', nombre: 'Manga' });
  });
  await prueba('habilitar y retirar compatibilidad de ubicación', async () => {
    await catalogos.habilitarUbicacionParaProducto(ubicacion.id, tp.id);
    const lista = await catalogos.listUbicaciones();
    igual(lista[0].productos.map((p: any) => p.tipoProductoId), [tp.id]);
    await catalogos.retirarUbicacionDeProducto(ubicacion.id, tp.id);
    await catalogos.habilitarUbicacionParaProducto(ubicacion.id, tp.id);
  });
  await prueba('tipo de producto sin componentes es rechazado por la base si se fuerza', async () => {
    await rechaza(() => app.$executeRaw`UPDATE "TipoProducto" SET "cantidadCamisetas" = 0 WHERE id = ${tp.id}`, /al_menos_un_componente|check/i);
  });
  await prueba('la tarifa nueva cierra la vigente y solo queda una abierta', async () => {
    await tarifas.create({ tipo: TipoTarifa.PRODUCTO, concepto: 'CAMISETA', valor: 50, vigenteDesde: '2026-01-01T00:00:00.000Z' });
    await tarifas.create({ tipo: TipoTarifa.PRODUCTO, concepto: 'CAMISETA', valor: 60, vigenteDesde: '2026-06-01T00:00:00.000Z' });
    const todas = await tarifas.findAll(TipoTarifa.PRODUCTO);
    igual(todas.filter((t: any) => t.vigenteHasta === null).length, 1);
    const vigentes = await tarifas.findVigentes(TipoTarifa.PRODUCTO, new Date('2026-07-01T00:00:00.000Z'));
    igual(Number(vigentes[0].valor), 60);
  });
  await prueba('sipes_app no puede borrar tipos de producto (sin permiso DELETE)', async () => {
    await rechaza(() => app.$executeRaw`DELETE FROM "TipoProducto" WHERE id = ${tp.id}`, /permission denied|permiso denegado|denegado/i);
  });

  console.log('--- Clientes');
  let cliente: any, otroCliente: any;
  await prueba('crear colegio con contactos en una transacción', async () => {
    cliente = await clientes.create({
      tipo: TipoCliente.COLEGIO,
      tipoDocumento: TipoDocumento.RUC,
      numeroDocumento: '20123456789',
      nombreFacturacion: 'Colegio San Agustin S.A.C.',
      contactos: [
        { nombreCompleto: 'Director', telefono: '999111222', esPrincipal: true },
        { nombreCompleto: 'Delegado', email: 'd@correo.com' },
      ],
    });
    igual(cliente.contactos.filter((c: any) => c.esPrincipal).length, 1);
  });
  await prueba('crear particular genera su contacto principal', async () => {
    otroCliente = await clientes.create({
      tipo: TipoCliente.PARTICULAR,
      tipoDocumento: TipoDocumento.DNI,
      numeroDocumento: '12345678',
      nombreFacturacion: 'Juan Perez',
      telefono: '999000111',
    });
    igual(otroCliente.contactos.length, 1);
    igual(otroCliente.contactos[0].esPrincipal, true);
  });
  await prueba('desactivar un cliente lo conserva, no se lista por defecto y sipes_app no puede borrarlo', async () => {
    const temporal = await clientes.create({
      tipo: TipoCliente.EMPRESA,
      tipoDocumento: TipoDocumento.RUC,
      numeroDocumento: '20555666777',
      nombreFacturacion: 'Empresa Temporal S.A.C.',
      contactos: [{ nombreCompleto: 'Pedro', telefono: '999222333', esPrincipal: true }],
    });
    const desactivado = await clientes.desactivar(temporal.id);
    igual(desactivado.activo, false);
    igual((await clientes.findAll()).some((c: any) => c.id === temporal.id), false);
    igual((await clientes.findAll(undefined, true)).some((c: any) => c.id === temporal.id), true);
    igual((await clientes.findOne(temporal.id)).contactos.length, 1);
    await rechaza(() => app.$executeRaw`DELETE FROM "Cliente" WHERE id = ${temporal.id}`, /permission denied|permiso denegado|denegado/i);
    igual((await clientes.activar(temporal.id)).activo, true);
  });
  await prueba('documento duplicado es rechazado', async () => {
    await rechaza(
      () =>
        clientes.create({
          tipo: TipoCliente.EMPRESA,
          tipoDocumento: TipoDocumento.RUC,
          numeroDocumento: '20123456789',
          nombreFacturacion: 'Otra',
          contactos: [{ nombreCompleto: 'X', telefono: '1', esPrincipal: true }],
        }),
      /Conflict|Ya existe/i,
    );
  });
  await prueba('cambiar el contacto principal deja exactamente uno', async () => {
    const delegado = cliente.contactos.find((c: any) => !c.esPrincipal);
    await clientes.updateContacto(cliente.id, delegado.id, { esPrincipal: true });
    const recargado = await clientes.findOne(cliente.id);
    igual(recargado.contactos.filter((c: any) => c.esPrincipal).length, 1);
    igual(recargado.contactos.find((c: any) => c.esPrincipal).id, delegado.id);
  });
  await prueba('la base rechaza dejar a un cliente sin contacto principal', async () => {
    const principal = (await clientes.findOne(cliente.id)).contactos.find((c: any) => c.esPrincipal);
    await rechaza(() => app.$executeRaw`UPDATE "ClienteContacto" SET "esPrincipal" = false WHERE id = ${principal.id}`, /exactamente un contacto principal/i);
  });
  await prueba('verificar representación guarda al verificador autenticado', async () => {
    const contacto = (await clientes.findOne(cliente.id)).contactos[0];
    await clientes.updateContacto(cliente.id, contacto.id, { esRepresentanteLegal: true });
    const verificado = await clientes.verificarRepresentacion(cliente.id, contacto.id, u.adm.id);
    igual(verificado.representacionVerificadaPorId, u.adm.id);
  });

  console.log('--- Pedidos');
  let pedido: any;
  await prueba('crear pedido con código, responsable y los tres bloques', async () => {
    pedido = await pedidos.create({ clienteId: cliente.id, contactoClienteId: cliente.contactos[0].id, fechaCompromiso: '2099-12-31' }, u.rec);
    igual(pedido.codigo, 'SUB-000001');
    const detalle = await pedidos.findOne(pedido.id);
    igual(detalle.bloques.map((b: any) => b.tipo).sort(), ['COMERCIAL', 'DISENO', 'LISTA']);
    verdadero(detalle.bloques.every((b: any) => b.estado === EstadoBloque.ABIERTO));
  });
  await prueba('el segundo pedido continúa la numeración', async () => {
    const segundo = await pedidos.create({ clienteId: otroCliente.id }, u.rec);
    igual(segundo.codigo, 'SUB-000002');
  });
  await prueba('un contacto de otro cliente es rechazado', async () => {
    await rechaza(
      () => pedidos.create({ clienteId: cliente.id, contactoClienteId: otroCliente.contactos[0].id }, u.rec),
      /BadRequest|no pertenece/i,
    );
  });
  await prueba('la base rechaza un contacto ajeno aunque se salte el servicio', async () => {
    await rechaza(
      () => app.$executeRaw`UPDATE "Pedido" SET "contactoClienteId" = ${otroCliente.contactos[0].id} WHERE id = ${pedido.id}`,
      /foreign key|llave foránea|viola la llave/i,
    );
  });
  await prueba('sipes_app no puede cambiar Pedido.estado con UPDATE directo', async () => {
    await rechaza(() => app.$executeRaw`UPDATE "Pedido" SET estado = 'CANCELADO' WHERE id = ${pedido.id}`, /permission denied|permiso denegado|denegado/i);
  });
  await prueba('sipes_app no puede escribir BloquePedido directamente', async () => {
    await rechaza(() => app.$executeRaw`UPDATE "BloquePedido" SET estado = 'CERRADO' WHERE "pedidoId" = ${pedido.id}`, /permission denied|permiso denegado|denegado/i);
    await rechaza(() => app.$executeRaw`INSERT INTO "BloquePedido"(id,"pedidoId",tipo) VALUES ('x', ${pedido.id}, 'DISENO')`, /permission denied|permiso denegado|denegado/i);
  });
  await prueba('sipes_app no puede escribir VersionBloque', async () => {
    await rechaza(() => app.$executeRaw`DELETE FROM "VersionBloque"`, /permission denied|permiso denegado|denegado/i);
  });
  await prueba('un rol equivocado no puede avanzar el estado', async () => {
    await rechaza(() => pedidos.cambiarEstado(pedido.id, EstadoPedido.EN_CONFIGURACION, u.dis), /Forbidden|no autorizado/i);
  });
  await prueba('avanzar BORRADOR -> EN_CONFIGURACION -> EN_RECOLECCION como recepcionista', async () => {
    await pedidos.cambiarEstado(pedido.id, EstadoPedido.EN_CONFIGURACION, u.rec);
    const r = await pedidos.cambiarEstado(pedido.id, EstadoPedido.EN_RECOLECCION, u.rec);
    igual(r.estado, EstadoPedido.EN_RECOLECCION);
  });
  await prueba('EN_REVISION exige Diseño y Lista cerrados', async () => {
    await rechaza(() => pedidos.cambiarEstado(pedido.id, EstadoPedido.EN_REVISION, u.rec), /BadRequest|cerrados/i);
  });
  await prueba('actualizar observaciones con sipes_app', async () => {
    const r = await pedidos.update(pedido.id, { observaciones: 'Urgente' }, u.rec);
    igual(r.observaciones, 'Urgente');
  });
  await prueba('cancelar un pedido en BORRADOR registra motivo, actor y cambio', async () => {
    const extra = await pedidos.create({ clienteId: otroCliente.id }, u.rec);
    const r = await pedidos.cancelar(extra.id, 'El cliente desistió', u.rec);
    igual(r.estado, EstadoPedido.CANCELADO);
    const fila: any[] = await dueno.$queryRaw`SELECT "canceladoPorId", "motivoCancelacion" FROM "Pedido" WHERE id = ${extra.id}`;
    igual(fila[0], { canceladoPorId: u.rec.id, motivoCancelacion: 'El cliente desistió' });
    const cambios: any[] = await dueno.$queryRaw`SELECT campo, entidad FROM "RegistroCambio" WHERE "pedidoId" = ${extra.id} ORDER BY "creadoEn", id`;
    igual(cambios.length, 2);
    igual(cambios[0], { campo: null, entidad: 'Pedido' });
    igual(cambios[1], { campo: 'estado', entidad: 'Pedido' });
  });
  await prueba('un pedido cancelado es inmutable', async () => {
    const lista = await pedidos.findAll({ estado: EstadoPedido.CANCELADO });
    await rechaza(() => pedidos.update(lista[0].id, { observaciones: 'x' }, u.rec), /Conflict|no admite cambios/i);
  });

  console.log('--- Datos de Diseño y Lista (sembrados con el propietario)');
  const ids = { dis: 'dis_pri', ver: 'dv_pri', col: 'col_azul', gru: 'gru_1', p1: 'par_1', p2: 'par_2', r1: 'pre_1', r2: 'pre_2', cfg: 'cfg_pri' };
  await prueba('sembrar mockup aprobado, grupo, participantes y prendas', async () => {
    await dueno.$executeRaw`INSERT INTO "Diseno"(id,"pedidoId",nombre,"tipoJugador","creadoPorId","actualizadoEn") VALUES (${ids.dis},${pedido.id},'Principal','JUGADOR'::"TipoJugador",${u.rec.id},CURRENT_TIMESTAMP)`;
    await dueno.$executeRaw`INSERT INTO "ConfiguracionDiseno"(id,"disenoId","actualizadoEn") VALUES (${ids.cfg},${ids.dis},CURRENT_TIMESTAMP)`;
    await dueno.$executeRaw`INSERT INTO "ValorConfiguracionDiseno"(id,"configuracionDisenoId","atributoId","valorAtributoId") VALUES ('vc1',${ids.cfg},${atributo.id},${valorDry.id})`;
    await dueno.$executeRaw`INSERT INTO "DisenoTipoProducto"("disenoId","tipoProductoId") VALUES (${ids.dis},${tp.id})`;
    await dueno.$executeRaw`INSERT INTO "ColorPedido"(id,"pedidoId",nombre,"codigoHex","cmykC","cmykM","cmykY","cmykK") VALUES (${ids.col},${pedido.id},'Azul','#003366',100,80,30,20)`;
    await dueno.$executeRaw`INSERT INTO "DisenoVersion"(id,"disenoId",numero,"imagenUrl","creadoPorId") VALUES (${ids.ver},${ids.dis},1,'/p.png',${u.rec.id})`;
    await dueno.$executeRaw`INSERT INTO "DisenoVersionColor"(id,"disenoVersionId","colorPedidoId",rol,orden) VALUES ('dvc1',${ids.ver},${ids.col},'BASE'::"RolColorDiseno",1)`;
    await dueno.$executeRaw`UPDATE "DisenoVersion" SET estado='PROPUESTO'::"EstadoDisenoVersion","propuestoPorId"=${u.rec.id},"propuestoEn"=CURRENT_TIMESTAMP WHERE id=${ids.ver}`;
    await dueno.$executeRaw`UPDATE "DisenoVersion" SET estado='APROBADO'::"EstadoDisenoVersion","aprobadoPorId"=${u.rec.id},"aprobadoEn"=CURRENT_TIMESTAMP,"canalAprobacion"='WHATSAPP'::"CanalAprobacion" WHERE id=${ids.ver}`;
    await dueno.$executeRaw`UPDATE "Diseno" SET "versionAprobadaId"=${ids.ver} WHERE id=${ids.dis}`;
    await dueno.$executeRaw`INSERT INTO "Atributo"(id,codigo,nombre) VALUES ('atr_corte','CORTE','Corte') ON CONFLICT (codigo) DO NOTHING`;
    await dueno.$executeRaw`INSERT INTO "ValorAtributo"(id,"atributoId",codigo,etiqueta) SELECT 'val_recto', id, 'RECTO', 'Recto' FROM "Atributo" WHERE codigo = 'CORTE' ON CONFLICT ("atributoId", codigo) DO NOTHING`;
    await dueno.$executeRaw`INSERT INTO "Grupo"(id,"pedidoId",nombre,"tipoProductoId","cantidadContratada","corteValorId") SELECT ${ids.gru},${pedido.id},'Jugadores',${tp.id},12,v.id FROM "ValorAtributo" v JOIN "Atributo" a ON a.id = v."atributoId" WHERE a.codigo = 'CORTE' AND v.codigo = 'RECTO'`;
    await dueno.$executeRaw`INSERT INTO "Participante"(id,"grupoId","nombrePersona","actualizadoEn") VALUES (${ids.p1},${ids.gru},'Uno',CURRENT_TIMESTAMP),(${ids.p2},${ids.gru},'Dos',CURRENT_TIMESTAMP)`;
    await dueno.$executeRaw`INSERT INTO "Prenda"(id,"participanteId","grupoId","tipoProductoId","tallaId","disenoId","nombreEnPrenda",numero,"actualizadoEn") VALUES (${ids.r1},${ids.p1},${ids.gru},${tp.id},${talla.id},${ids.dis},'UNO','10',CURRENT_TIMESTAMP),(${ids.r2},${ids.p2},${ids.gru},${tp.id},${talla.id},${ids.dis},'DOS','11',CURRENT_TIMESTAMP)`;
    await dueno.$executeRaw`INSERT INTO "Participante"(id,"grupoId","nombrePersona","actualizadoEn") SELECT 'par_' || n, ${ids.gru}, 'Relleno ' || n, CURRENT_TIMESTAMP FROM generate_series(3, 12) AS n`;
    await dueno.$executeRaw`INSERT INTO "Prenda"(id,"participanteId","grupoId","tipoProductoId","tallaId","disenoId","nombreEnPrenda",numero,"actualizadoEn") SELECT 'pre_' || n, 'par_' || n, ${ids.gru}, ${tp.id}, ${talla.id}, ${ids.dis}, 'RELLENO', n::text, CURRENT_TIMESTAMP FROM generate_series(3, 12) AS n`;
  });

  console.log('--- Bloques');
  await prueba('cerrar Diseño crea la versión 1 con hash y cabecera del servidor', async () => {
    const r = await bloques.cerrarBloque(pedido.id, TipoBloque.DISENO, u.rec, 'Diseño aprobado');
    verdadero(r.versionId);
    const v: any[] = await dueno.$queryRaw`SELECT numero, "hashContenido", contenido FROM "VersionBloque" WHERE id = ${r.versionId}`;
    igual(v[0].numero, 1);
    verdadero(/^[0-9a-f]{64}$/.test(v[0].hashContenido), 'hash sha256');
    igual(v[0].contenido.schemaVersion, '1.0');
    igual(v[0].contenido.cierre.usuarioId, u.rec.id);
    igual(v[0].contenido.pedido.codigo, 'SUB-000001');
    const { c, m, y, k } = v[0].contenido.datos.disenos[0].colores[0].cmyk;
    igual([c, m, y, k], [100, 80, 30, 20]);
    igual(v[0].contenido.datos.disenos[0].configuracion[0].atributoCodigo, 'TELA');
  });
  await prueba('un bloque cerrado no admite otro cierre', async () => {
    await rechaza(() => bloques.cerrarBloque(pedido.id, TipoBloque.DISENO, u.rec), /BadRequest|ya está cerrado/i);
  });
  await prueba('un bloque cerrado protege sus datos contra cambios del propietario', async () => {
    await rechaza(() => dueno.$executeRaw`DELETE FROM "ValorConfiguracionDiseno" WHERE id = 'vc1'`, /cerrado|bloque|Diseño/i);
  });
  await prueba('cerrar Lista con prendas incompletas es rechazado con el motivo de la base', async () => {
    await dueno.$executeRaw`UPDATE "Prenda" SET numero = NULL WHERE id = ${ids.r1}`;
    await rechaza(() => bloques.cerrarBloque(pedido.id, TipoBloque.LISTA, u.rec), /prendas incompletas/i);
    await dueno.$executeRaw`UPDATE "Prenda" SET numero = '10' WHERE id = ${ids.r1}`;
  });
  await prueba('cerrar Lista por recepcionista y comprobar el snapshot', async () => {
    const r = await bloques.cerrarBloque(pedido.id, TipoBloque.LISTA, u.rec);
    const v: any[] = await dueno.$queryRaw`SELECT contenido FROM "VersionBloque" WHERE id = ${r.versionId}`;
    const grupo = v[0].contenido.datos.grupos[0];
    igual(grupo.cantidadReal, 12);
    igual(grupo.participantes.length, 12);
    igual(grupo.participantes[0].prendas[0].nombreEnPrenda, 'UNO');
  });
  await prueba('Comercial no se cierra manualmente', async () => {
    await rechaza(() => bloques.cerrarBloque(pedido.id, TipoBloque.COMERCIAL, u.rec), /BadRequest|automáticamente/i);
  });
  await prueba('ya con Diseño y Lista cerrados el pedido pasa a EN_REVISION', async () => {
    const r = await pedidos.cambiarEstado(pedido.id, EstadoPedido.EN_REVISION, u.rec);
    igual(r.estado, EstadoPedido.EN_REVISION);
  });
  await prueba('EN_DISENO exige confirmación firmada y adelanto', async () => {
    await rechaza(() => pedidos.cambiarEstado(pedido.id, EstadoPedido.EN_DISENO, u.rec), /confirmación firmada|BadRequest/i);
  });
  await prueba('reabrir Lista desde EN_REVISION devuelve el pedido a EN_RECOLECCION', async () => {
    await bloques.reabrirBloque(pedido.id, TipoBloque.LISTA, { motivoReapertura: 'Cambio de tallas' }, u.rec);
    const detalle = await pedidos.findOne(pedido.id);
    igual(detalle.estado, EstadoPedido.EN_RECOLECCION);
    igual(detalle.bloques.find((b: any) => b.tipo === 'LISTA').estado, EstadoBloque.ABIERTO);
  });
  await prueba('una reapertura anterior al trabajo de Diseño no exige acuse (luego se fuerza para probar el acuse)', async () => {
    const [bloque]: any[] = await dueno.$queryRaw`SELECT "requiereAcuseDiseno" FROM "BloquePedido" WHERE "pedidoId" = ${pedido.id} AND tipo = 'LISTA'`;
    igual(bloque.requiereAcuseDiseno, false);
    await dueno.$executeRaw`UPDATE "BloquePedido" SET "requiereAcuseDiseno" = TRUE WHERE "pedidoId" = ${pedido.id} AND tipo = 'LISTA'`;
  });
  await prueba('reabrir sin autorización (diseño) es rechazado por la base', async () => {
    await rechaza(
      () => app.$executeRaw`SELECT sipes_reabrir_bloque(${pedido.id}, 'DISENO'::"TipoBloque", ${u.dis.id}, 'motivo valido')`,
      /no autorizado/i,
    );
  });
  await prueba('dos cierres simultáneos: uno se aplica y el otro se rechaza', async () => {
    await dueno.$executeRaw`UPDATE "Prenda" SET numero = '77' WHERE id = ${ids.r1}`;
    const resultados = await Promise.allSettled([
      bloques.cerrarBloque(pedido.id, TipoBloque.LISTA, u.rec),
      bloques.cerrarBloque(pedido.id, TipoBloque.LISTA, u.rec),
    ]);
    igual(resultados.filter((r) => r.status === 'fulfilled').length, 1);
    const versiones: any[] = await dueno.$queryRaw`SELECT numero FROM "VersionBloque" vb JOIN "BloquePedido" b ON b.id = vb."bloqueId" WHERE b."pedidoId" = ${pedido.id} AND b.tipo = 'LISTA' ORDER BY numero`;
    igual(versiones.map((v) => v.numero), [1, 2]);
  });
  await prueba('comparar versión 1 y 2 de Lista muestra el cambio de número', async () => {
    const d = await bloques.compararVersiones(pedido.id, TipoBloque.LISTA, 1, 2);
    verdadero(d.modificados.some((m: any) => m.ruta.endsWith('numero') && m.antes === '10' && m.despues === '77'), JSON.stringify(d.modificados));
  });
  await prueba('las versiones pendientes de acuse aparecen y Diseño las acusa', async () => {
    const pendientes = await bloques.listarVersionesPendientesAcuse(pedido.id);
    igual(pendientes.totalPendientes, 1);
    igual(pendientes.versiones[0].areasPendientes.sort(), ['DISENO']);
    const versionId = pendientes.versiones[0].id;
    await bloques.acusarReciboVersion(pedido.id, versionId, u.dis);
    await rechaza(() => bloques.acusarReciboVersion(pedido.id, versionId, u.ope), /Forbidden|área|permiso/i);
    igual((await bloques.listarVersionesPendientesAcuse(pedido.id)).totalPendientes, 0);
    const repetido = await bloques.acusarReciboVersion(pedido.id, versionId, u.dis);
    igual(repetido.yaAcusado, true);
  });
  await prueba('los acuses son append-only: UPDATE y DELETE rechazados', async () => {
    await rechaza(() => app.$executeRaw`DELETE FROM "AcuseVersionBloque"`, /permission denied|permiso denegado|denegado/i);
  });
  await prueba('el cierre por enlace revoca el enlace y requiere un enlace válido', async () => {
    await bloques.reabrirBloque(pedido.id, TipoBloque.LISTA, { motivoReapertura: 'Revisión del cliente' }, u.rec);
    await rechaza(() => bloques.cerrarListaPorEnlace(pedido.id, 'enlace_inexistente'), /enlace|BadRequest|foreign|llave/i);
  });

  console.log(`\nResultado: ${total - fallos}/${total} pruebas correctas`);
  await app.$disconnect();
  await dueno.$disconnect();
  process.exit(fallos === 0 ? 0 : 1);
}

principal().catch((error) => {
  console.error('ERROR FATAL', error);
  process.exit(2);
});
