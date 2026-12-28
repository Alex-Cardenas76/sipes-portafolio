import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Flujo, URL_APP, URL_DUENO, cargar, exito, fijarBase, guardarContrato, igual, prueba, rechazado, rechazado_sql, resumen, verdadero } from './infraestructura-flujo';
import { registrarPruebasCierresAuditoria } from './pruebas-cierres-auditoria';
import { registrarPruebasComercial } from './pruebas-comercial';
import { registrarPruebasDisenoLista } from './pruebas-diseno-lista';
import { registrarPruebasProduccionEntrega } from './pruebas-produccion-entrega';

async function principal() {
  const { PrismaModule } = cargar('core/prisma/prisma.module');
  const { PrismaExceptionFilter } = cargar('core/filters/prisma-exception.filter');
  const { OcultarCamposInternosInterceptor } = cargar('core/interceptors/ocultar-campos-internos.interceptor');
  const { AuthModule } = cargar('modules/1-nucleo-comercial/auth/auth.module');
  const { ClienteModule } = cargar('modules/1-nucleo-comercial/clientes/cliente.module');
  const { CatalogoModule } = cargar('modules/1-nucleo-comercial/catalogos/catalogo.module');
  const { PedidoModule } = cargar('modules/1-nucleo-comercial/pedidos/pedido.module');
  const { BloqueModule } = cargar('modules/1-nucleo-comercial/bloques/bloque.module');
  const { OperacionPrendasModule } = cargar('modules/2-operacion-prendas/operacion-prendas.module');
  const { DominioDisenoModule } = cargar('modules/3-diseno/dominio-diseno.module');
  const { MockupStorageService } = cargar('modules/3-diseno/diseno/mockup-storage.service');
  const { FuenteStorageService } = cargar('modules/2-operacion-prendas/documentos-fuente/fuente-storage.service');
  const { ComercialModule } = cargar('modules/1-nucleo-comercial/comercial/comercial.module');
  const { RegalosModule } = cargar('modules/1-nucleo-comercial/regalos/regalos.module');
  const { EntregaModule } = cargar('modules/1-nucleo-comercial/entrega/entrega.module');
  const { TallerProduccionModule } = cargar('modules/4-taller-produccion/taller-produccion.module');
  const { DominioAuditoriaModule } = cargar('modules/5-auditoria/dominio-auditoria.module');
  const { ProformaStorageService } = cargar('modules/1-nucleo-comercial/comercial/proforma-storage.service');
  const { TallerStorageService } = cargar('modules/4-taller-produccion/taller-storage.service');

  const almacenMockups = {
    async subir(pedidoId: string, disenoId: string) {
      const ruta = `${pedidoId}/${disenoId}/${Math.random().toString(16).slice(2)}.png`;
      return { path: ruta, referencia: `storage://sipes-mockups/${ruta}` };
    },
    async firmar() {
      return { url: 'https://storage.prueba/firmada', expiraEnSegundos: 300 };
    },
    async eliminar() {},
  };
  const almacenFuentes = {
    async subir(pedidoId: string) {
      const ruta = `${pedidoId}/${Math.random().toString(16).slice(2)}.pdf`;
      return { path: ruta, referencia: `storage://sipes-fuentes/${ruta}` };
    },
    async firmar() {
      return { url: 'https://storage.prueba/descarga', expiraEnSegundos: 60 };
    },
    async limpiarNoRegistrado() {},
  };

  let ultimoPdf: Buffer | null = null;
  const referenciaProforma = (pedidoId: string, carpeta: string) => {
    const ruta = `${pedidoId}/${carpeta}/${Math.random().toString(16).slice(2)}.pdf`;
    return { path: ruta, referencia: `storage://sipes-proformas/${ruta}` };
  };
  const almacenProformas = {
    async subirPdfGenerado(pedidoId: string, contenido: Buffer) {
      ultimoPdf = contenido;
      return referenciaProforma(pedidoId, 'proformas');
    },
    async subirPdfEmitido(pedidoId: string, archivoSubido: any) {
      if (!archivoSubido.buffer.subarray(0, 4).equals(Buffer.from('%PDF'))) throw new BadRequestException('El archivo no es un PDF.');
      ultimoPdf = archivoSubido.buffer;
      return referenciaProforma(pedidoId, 'proformas');
    },
    async subirPdfFirmado(pedidoId: string, archivoSubido: any) {
      if (!archivoSubido.buffer.subarray(0, 4).equals(Buffer.from('%PDF'))) throw new BadRequestException('El archivo no es un PDF.');
      return referenciaProforma(pedidoId, 'proformas-firmadas');
    },
    async subirCapturaFirma(pedidoId: string, archivoSubido: any) {
      const esPdf = archivoSubido.buffer.subarray(0, 4).equals(Buffer.from('%PDF'));
      const esPng = archivoSubido.buffer.subarray(1, 4).equals(Buffer.from('PNG'));
      if (!esPdf && !esPng) throw new BadRequestException('El archivo no es un PDF ni una imagen.');
      return referenciaProforma(pedidoId, 'confirmaciones-firmadas');
    },
    async subirComprobante(pedidoId: string) {
      return referenciaProforma(pedidoId, 'comprobantes');
    },
    async firmar() {
      return { url: 'https://storage.prueba/proforma', expiraEnSegundos: 120 };
    },
    async eliminar() {},
  };
  const almacenTaller = {
    async subirPreview(carpeta: string) {
      const ruta = `${carpeta}/${Math.random().toString(16).slice(2)}.png`;
      return { path: ruta, referencia: `storage://sipes-taller/${ruta}` };
    },
    async firmar() {
      return { url: 'https://storage.prueba/taller', expiraEnSegundos: 300 };
    },
    async eliminar() {},
  };

  const modulo = await Test.createTestingModule({
    imports: [
      ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5000 }]),
      PrismaModule,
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
  })
    .overrideProvider(MockupStorageService)
    .useValue(almacenMockups)
    .overrideProvider(FuenteStorageService)
    .useValue(almacenFuentes)
    .overrideProvider(ProformaStorageService)
    .useValue(almacenProformas)
    .overrideProvider(TallerStorageService)
    .useValue(almacenTaller)
    .compile();

  const app = modulo.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  await app.listen(0);
  fijarBase((await app.getUrl()).replace('[::1]', 'localhost'));

  const dueno = new PrismaClient({ datasourceUrl: URL_DUENO });
  // Las respuestas ya no exponen referencias internas (storage://, ids de auditoría): se leen de la base.
  const campoDe = async (tabla: string, id: string, campo: string): Promise<any> => {
    const filas: any[] = await dueno.$queryRawUnsafe(`SELECT "${campo}" AS valor FROM "${tabla}" WHERE id = $1`, id);
    return filas[0]?.valor;
  };
  const hash = await bcrypt.hash('Admin12345', 10);
  await dueno.$executeRaw`INSERT INTO "Usuario"(id,nombre,email,"passwordHash",rol,"actualizadoEn") VALUES ('usr_admin','Administración','admin@sublitex.com',${hash},'ADMINISTRADOR'::"RolUsuario",CURRENT_TIMESTAMP)`;
  const firmador = app.get(JwtService, { strict: false });
  const jwt: Record<string, string> = {
    adm: firmador.sign({ sub: 'usr_admin', email: 'admin@sublitex.com', rol: 'ADMINISTRADOR' }),
  };
  const usuarios: Record<string, any> = {};

  console.log('--- Preparación');
  await prueba('crear usuarios y catálogos', async () => {
    for (const [clave, rol] of [['rec', 'RECEPCIONISTA'], ['dis', 'DISENO'], ['ope', 'OPERARIO_PRODUCCION']]) {
      usuarios[clave] = await exito('POST', '/api/auth/register', jwt.adm, { email: `${clave}@sublitex.com`, password: 'Clave12345', nombre: clave, rol });
      jwt[clave] = firmador.sign({ sub: usuarios[clave].id, email: usuarios[clave].email, rol });
    }
  });

  let tipo: any, tallaM: any, tallaL: any, tela: any, valorDry: any, valorMicro: any, ubicacion: any, corte: any, corteFem: any, corteRecto: any, corteEntallado: any;
  await prueba('catálogo de producto, tallas, atributos y ubicación', async () => {
    tipo = await exito('POST', '/api/catalogos/tipos-producto', jwt.adm, { codigo: 'CAMISETA', nombre: 'Camiseta', cantidadCamisetas: 1 });
    tallaM = await exito('POST', '/api/catalogos/tallas', jwt.adm, { tipoProductoId: tipo.id, codigo: 'M', etiqueta: 'M' });
    tallaL = await exito('POST', '/api/catalogos/tallas', jwt.adm, { tipoProductoId: tipo.id, codigo: 'L', etiqueta: 'L' });
    tela = await exito('POST', '/api/catalogos/atributos', jwt.adm, { codigo: 'TELA', nombre: 'Tela', obligatorio: true, criticoProduccion: true });
    valorDry = await exito('POST', `/api/catalogos/atributos/${tela.id}/valores`, jwt.adm, { codigo: 'DRY_FIT', etiqueta: 'Dry Fit' });
    valorMicro = await exito('POST', `/api/catalogos/atributos/${tela.id}/valores`, jwt.adm, { codigo: 'MICRO', etiqueta: 'Microfibra' });
    corte = await exito('POST', '/api/catalogos/atributos', jwt.adm, { codigo: 'CORTE', nombre: 'Corte' });
    corteFem = await exito('POST', `/api/catalogos/atributos/${corte.id}/valores`, jwt.adm, { codigo: 'FEMENINO', etiqueta: 'Femenino' });
    corteRecto = await exito('POST', `/api/catalogos/atributos/${corte.id}/valores`, jwt.adm, { codigo: 'RECTO', etiqueta: 'Recto' });
    corteEntallado = await exito('POST', `/api/catalogos/atributos/${corte.id}/valores`, jwt.adm, { codigo: 'ENTALLADO', etiqueta: 'Entallado' });
    ubicacion = await exito('POST', '/api/catalogos/ubicaciones', jwt.adm, { codigo: 'MANGA', nombre: 'Manga' });
    await exito('POST', `/api/catalogos/ubicaciones/${ubicacion.id}/tipos-producto/${tipo.id}`, jwt.adm);
  });

  let cliente: any, pedido: any;
  await prueba('cliente y pedido hasta EN_RECOLECCION', async () => {
    cliente = await exito('POST', '/api/clientes', jwt.rec, {
      tipo: 'COLEGIO', tipoDocumento: 'RUC', numeroDocumento: '20123456789', nombreFacturacion: 'Colegio San Agustin',
      contactos: [{ nombreCompleto: 'Directora', telefono: '999111222', esPrincipal: true }],
    });
    pedido = await exito('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id, fechaCompromiso: '2099-12-31' });
    await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_CONFIGURACION' });
    await exito('PATCH', `/api/pedidos/${pedido.id}/estado`, jwt.rec, { estado: 'EN_RECOLECCION' });
  });

  console.log('--- Ficha del pedido');
  await prueba('pedido con los datos de ficha: fecha de ingreso solo de administrador, diseñadores y código legado', async () => {
    const datos = {
      clienteId: cliente.id, responsableInternoId: usuarios.rec.id, fechaPedido: '2026-09-01', fechaCompromiso: '2026-09-20',
      codigoLegado: 'P-2026-006', nombreProyecto: 'Inca Azul', deporte: 'FÚTBOL', vendedorExterno: 'Externo', disenadorId: usuarios.dis.id,
    };
    await rechazado('POST', '/api/pedidos', jwt.rec, datos, [403]);
    const completo = await exito('POST', '/api/pedidos', jwt.adm, datos);
    igual([completo.codigoLegado, completo.nombreProyecto, completo.deporte, completo.vendedorExterno], ['P-2026-006', 'Inca Azul', 'FÚTBOL', 'Externo']);
    igual(completo.disenador.id, usuarios.dis.id);
    igual(completo.coDisenador, null);
    igual(completo.fechaPedido, '2026-09-01T05:00:00.000Z');
    const detalle = await exito('GET', `/api/pedidos/${completo.id}`, jwt.rec);
    igual([detalle.codigoLegado, detalle.numeroGuia, detalle.claveEntregadaEn], ['P-2026-006', null, null]);
    await rechazado('POST', '/api/pedidos', jwt.adm, { ...datos, fechaPedido: '2099-01-01', fechaCompromiso: undefined }, [400]);
    await rechazado('POST', '/api/pedidos', jwt.adm, datos, [409]);
    await rechazado('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id, disenadorId: usuarios.rec.id }, [400]);
    await rechazado('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id, coDisenadorId: usuarios.dis.id }, [400]);
    await rechazado('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id, disenadorId: usuarios.dis.id, coDisenadorId: usuarios.dis.id }, [400]);
    await rechazado('POST', '/api/pedidos', jwt.rec, { clienteId: cliente.id, deporte: '' }, [400]);
  });
  await prueba('actualizar la ficha, listar con filtros y reglas de la base para los diseñadores', async () => {
    const [completo] = (await exito('GET', '/api/pedidos?q=P-2026-006', jwt.rec));
    verdadero(completo, 'la búsqueda por código legado no encontró el pedido');
    await rechazado('PATCH', `/api/pedidos/${completo.id}`, jwt.rec, { coDisenadorId: 'usr_admin' }, [400]);
    const conApoyo = await exito('PATCH', `/api/pedidos/${completo.id}`, jwt.rec, { nombreProyecto: 'Inca Azul Sub-17', deporte: 'FUTSAL' });
    igual([conApoyo.nombreProyecto, conApoyo.deporte], ['Inca Azul Sub-17', 'FUTSAL']);
    igual((await exito('GET', '/api/pedidos?deporte=futsal', jwt.rec)).map((x: any) => x.id), [completo.id]);
    igual((await exito('GET', `/api/pedidos?disenadorId=${usuarios.dis.id}`, jwt.rec)).map((x: any) => x.id), [completo.id]);
    igual((await exito('GET', '/api/pedidos?q=sub-17', jwt.rec)).map((x: any) => x.id), [completo.id]);
    const sinApoyo = await exito('PATCH', `/api/pedidos/${completo.id}`, jwt.rec, { disenadorId: null });
    igual(sinApoyo.disenador, null);
    await rechazado('PATCH', `/api/pedidos/${completo.id}`, jwt.rec, { coDisenadorId: usuarios.dis.id }, [400]);
    await rechazado_sql(() => dueno.$executeRaw`UPDATE "Pedido" SET "disenadorId" = ${usuarios.rec.id} WHERE id = ${completo.id}`, /debe ser un usuario DISENO activo/i);
    await rechazado_sql(
      () => dueno.$executeRaw`UPDATE "Pedido" SET "disenadorId" = ${usuarios.dis.id}, "coDisenadorId" = ${usuarios.dis.id} WHERE id = ${completo.id}`,
      /pedido_disenadores_coherentes/i,
    );
    await rechazado_sql(() => dueno.$executeRaw`UPDATE "Pedido" SET "codigoLegado" = '   ' WHERE id = ${completo.id}`, /pedido_codigo_legado_no_vacio/i);
    const auditoria: any[] = await dueno.$queryRaw`SELECT campo FROM "RegistroCambio" WHERE "pedidoId" = ${completo.id} AND entidad = 'Pedido' AND campo IS NOT NULL`;
    verdadero(['nombreProyecto', 'deporte', 'disenadorId'].every((c) => auditoria.some((f) => f.campo === c)), 'los cambios de ficha deben quedar auditados');
  });

  const flujo: Flujo = {
    dueno,
    jwt,
    usuarios,
    campoDe,
    firmador,
    ultimoPdf: () => ultimoPdf,
    hashAdmin: hash,
    datos: { tipo, tallaM, tallaL, tela, valorDry, valorMicro, ubicacion, corte, corteFem, corteRecto, corteEntallado, cliente, pedido },
  };
  await registrarPruebasDisenoLista(flujo);

  await registrarPruebasCierresAuditoria(flujo);

  await registrarPruebasComercial(flujo);

  await registrarPruebasProduccionEntrega(flujo);

  console.log('--- Permisos del rol no propietario');
  await prueba('sipes_app no puede saltarse el candado desde SQL directo', async () => {
    const app_ = new PrismaClient({ datasourceUrl: URL_APP });
    for (const consulta of [
      () => app_.$executeRawUnsafe(`UPDATE "BloquePedido" SET estado = 'ABIERTO'`),
      () => app_.$executeRawUnsafe(`DELETE FROM "VersionBloque"`),
      () => app_.$executeRawUnsafe(`UPDATE "Pedido" SET estado = 'CANCELADO'`),
      () => app_.$executeRawUnsafe(`UPDATE "DocumentoFuentePedido" SET "nombreOriginal" = 'x'`),
      () => app_.$executeRawUnsafe(`DELETE FROM "RegistroCambio"`),
      () => app_.$executeRawUnsafe(`UPDATE "Pago" SET monto = 1`),
      () => app_.$executeRawUnsafe(`DELETE FROM "Pago"`),
      () => app_.$executeRawUnsafe(`DELETE FROM "SolicitudCambio"`),
    ]) {
      let rechazada = false;
      try {
        await consulta();
      } catch (error: any) {
        rechazada = /permission denied|permiso denegado|denegado/i.test(`${error?.message} ${JSON.stringify(error?.meta ?? {})}`);
      }
      verdadero(rechazada, 'la consulta debió ser rechazada por permisos');
    }
    await app_.$disconnect();
  });

  guardarContrato(
    SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('SIPES API').setVersion('1.0.0').addBearerAuth().build()) as any,
  );

  const { total, fallos } = resumen();
  console.log(`\nResultado: ${total - fallos}/${total} pruebas correctas`);
  await app.close();
  await dueno.$disconnect();
  process.exit(fallos === 0 ? 0 : 1);
}

principal().catch((error) => {
  console.error('ERROR FATAL', error);
  process.exit(2);
});
