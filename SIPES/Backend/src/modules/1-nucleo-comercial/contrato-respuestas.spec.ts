import 'reflect-metadata';
import { AreaAcuse, BaseTarifa, CanalCierre, EstadoBloque, EstadoPedido, TipoBloque, TipoCliente, TipoDocumento } from '@prisma/client';
import { UsuarioResumenRespuesta, UsuarioRespuesta } from './auth/dto/usuario.respuesta';
import { ClienteDetalleRespuesta, ClienteRespuesta, ContactoRespuesta } from './clientes/dto/cliente.respuesta';
import {
  AtributoRespuesta,
  CompatibilidadUbicacionRespuesta,
  TallaRespuesta,
  TarifaRespuesta,
  TipoProductoRespuesta,
  UbicacionRespuesta,
  ValorAtributoRespuesta,
} from './catalogos/dto/catalogo.respuesta';
import { PedidoDetalleRespuesta, PedidoRespuesta } from './pedidos/dto/pedido.respuesta';
import {
  AcusarReciboRespuesta,
  AcuseRespuesta,
  BloqueRespuesta,
  CierreBloqueRespuesta,
  PendientesAcuseRespuesta,
  VersionBloqueRespuesta,
} from './bloques/dto/bloque.respuesta';

const ahora = new Date('2026-10-21T14:00:00.000Z');

function documentadas(clase: Function): string[] {
  const propiedades: string[] = Reflect.getMetadata('swagger/apiModelPropertiesArray', clase.prototype) ?? [];
  return propiedades.map((propiedad) => propiedad.replace(/^:/, '')).sort();
}

function esperarContrato(clase: Function, resultado: object) {
  expect(Object.keys(resultado).sort()).toEqual(documentadas(clase));
}

const filaContacto = {
  id: 'con_1',
  clienteId: 'cli_1',
  nombreCompleto: 'David Pérez',
  cargo: null,
  email: null,
  telefono: '999',
  tipoDocumento: null,
  numeroDocumento: null,
  esPrincipal: true,
  esRepresentanteLegal: false,
  representacionVerificadaEn: null,
  representacionVerificadaPorId: null,
  recibeComprobante: false,
  creadoEn: ahora,
  actualizadoEn: ahora,
};

const filaCliente = {
  id: 'cli_1',
  tipo: 'COLEGIO' as TipoCliente,
  tipoDocumento: 'RUC' as TipoDocumento,
  numeroDocumento: '20123456789',
  nombreFacturacion: 'Colegio',
  nombreComercial: null,
  direccion: null,
  distrito: null,
  provincia: null,
  departamento: null,
  observaciones: null,
  activo: true,
  creadoEn: ahora,
  actualizadoEn: ahora,
  contactos: [filaContacto],
  pedidos: [{ id: 'ped_1', codigo: 'SUB-000001', estado: 'BORRADOR' as EstadoPedido, fechaPedido: ahora, fechaCompromiso: null }],
};

const filaPedido = {
  id: 'ped_1',
  codigo: 'SUB-000001',
  estado: 'BORRADOR' as EstadoPedido,
  fechaPedido: ahora,
  fechaCompromiso: null,
  observaciones: null,
  codigoLegado: 'P-2026-001',
  nombreProyecto: 'Inca Azul',
  deporte: 'FÚTBOL',
  vendedorExterno: null,
  numeroGuia: null,
  claveEntregadaEn: ahora,
  telaValor: { id: 'tel_1', codigo: 'PUMA', etiqueta: 'Puma' },
  indicacionesCliente: 'Nombre atrás',
  disenador: { id: 'usr_2', nombre: 'Angel' },
  coDisenador: null,
  creadoEn: ahora,
  actualizadoEn: ahora,
  creadoPorId: 'usr_1',
  responsableInternoId: 'usr_1',
  cliente: { id: 'cli_1', tipo: 'COLEGIO' as TipoCliente, nombreFacturacion: 'Colegio', numeroDocumento: '2012', activo: true },
  contactoCliente: { id: 'con_1', nombreCompleto: 'David', telefono: null, email: null, clienteId: 'cli_1' },
  responsableInterno: { id: 'usr_1', nombre: 'Ana', email: 'a@s.com', rol: 'RECEPCIONISTA' },
  creadoPor: { id: 'usr_1', nombre: 'Ana' },
  canceladoEn: null,
  motivoCancelacion: null,
  entregadoEn: null,
  bloques: [{ id: 'blo_1', tipo: 'DISENO' as TipoBloque, estado: 'ABIERTO' as EstadoBloque, canalCierre: null, cerradoEn: null }],
};

const filaVersion = {
  id: 'ver_1',
  numero: 1,
  canalCierre: 'RECEPCIONISTA' as CanalCierre,
  cerradoEn: ahora,
  motivoCierre: null,
  contenido: {},
  acuses: [{ area: 'DISENO' as AreaAcuse, usuarioId: 'usr_1', acusadoEn: ahora }],
};

const filaBloque = {
  id: 'blo_1',
  tipo: 'LISTA' as TipoBloque,
  estado: 'CERRADO' as EstadoBloque,
  canalCierre: 'RECEPCIONISTA' as CanalCierre,
  cerradoEn: ahora,
  cerradoPorUsuarioId: 'usr_1',
  cerradoPorUsuario: { id: 'usr_1', nombre: 'Ana', rol: 'RECEPCIONISTA' },
  reabiertoPor: null,
  reabiertoEn: null,
  motivoReapertura: null,
  versiones: [filaVersion],
};

describe('el contrato documentado coincide con lo que producen los mapeadores', () => {
  it('Auth', () => {
    const usuario = { id: 'u', email: 'e', nombre: 'n', rol: 'DISENO' as any, activo: true, creadoEn: ahora, actualizadoEn: ahora, passwordHash: 'x' };
    esperarContrato(UsuarioResumenRespuesta, UsuarioResumenRespuesta.desde(usuario));
    esperarContrato(UsuarioRespuesta, UsuarioRespuesta.desde({ ...usuario, invitacionPendiente: true, correoVerificadoEn: ahora }));
  });

  it('Auth: los campos de invitación y correo verificado solo salen cuando hay dato', () => {
    const usuario = { id: 'u', email: 'e', nombre: 'n', rol: 'DISENO' as any, activo: true, creadoEn: ahora };

    expect(Object.keys(UsuarioRespuesta.desde(usuario))).not.toEqual(expect.arrayContaining(['invitacionPendiente', 'correoVerificado']));
    expect(UsuarioRespuesta.desde({ ...usuario, correoVerificadoEn: null })).toMatchObject({ correoVerificado: false });
  });

  it('Clientes', () => {
    esperarContrato(ContactoRespuesta, ContactoRespuesta.desde(filaContacto));
    esperarContrato(ClienteRespuesta, ClienteRespuesta.desde(filaCliente));
    esperarContrato(ClienteDetalleRespuesta, ClienteDetalleRespuesta.desde(filaCliente));
  });

  it('Catálogos', () => {
    esperarContrato(
      TipoProductoRespuesta,
      TipoProductoRespuesta.desde({ id: 'a', codigo: 'c', nombre: 'n', orden: 0, activo: true, cantidadCamisetas: 1, cantidadShorts: 0, cantidadParesMedias: 0, cantidadFaldas: 0 }),
    );
    esperarContrato(TallaRespuesta, TallaRespuesta.desde({ id: 'a', tipoProductoId: 'b', codigo: 'M', etiqueta: 'M', orden: 0, activo: true }));
    esperarContrato(ValorAtributoRespuesta, ValorAtributoRespuesta.desde({ id: 'a', atributoId: 'b', codigo: 'c', etiqueta: 'e', orden: 0, activo: true }));
    esperarContrato(
      AtributoRespuesta,
      AtributoRespuesta.desde({ id: 'a', codigo: 'c', nombre: 'n', obligatorio: true, criticoProduccion: false, orden: 0, activo: true, valores: [] }),
    );
    esperarContrato(UbicacionRespuesta, UbicacionRespuesta.desde({ id: 'a', codigo: 'c', nombre: 'n', orden: 0, activo: true, productos: [{ tipoProductoId: 't' }] }));
    esperarContrato(CompatibilidadUbicacionRespuesta, CompatibilidadUbicacionRespuesta.desde({ ubicacionId: 'u', tipoProductoId: 't' }));
    esperarContrato(
      TarifaRespuesta,
      TarifaRespuesta.desde({ id: 'a', tipo: 'PRODUCTO', concepto: 'c', base: 'PRENDA' as BaseTarifa, valor: 50, vigenteDesde: ahora, vigenteHasta: null, activo: true, nota: null }),
    );
  });

  it('Pedidos', () => {
    esperarContrato(PedidoRespuesta, PedidoRespuesta.desde(filaPedido));
    esperarContrato(PedidoDetalleRespuesta, PedidoDetalleRespuesta.desde(filaPedido));
  });

  it('Bloques', () => {
    esperarContrato(AcuseRespuesta, AcuseRespuesta.desde(filaVersion.acuses[0]));
    esperarContrato(VersionBloqueRespuesta, VersionBloqueRespuesta.desde(filaVersion));
    esperarContrato(BloqueRespuesta, BloqueRespuesta.desde(filaBloque));
    esperarContrato(CierreBloqueRespuesta, CierreBloqueRespuesta.desde({ versionId: 'v', bloques: [filaBloque] }));
    esperarContrato(AcusarReciboRespuesta, AcusarReciboRespuesta.desde({ yaAcusado: false, area: 'DISENO' as any, acuse: filaVersion.acuses[0] }));
    esperarContrato(
      PendientesAcuseRespuesta,
      PendientesAcuseRespuesta.desde({ pedidoId: 'p', alertaTallerActiva: false, totalPendientes: 0, versiones: [] }),
    );
  });
});

describe('campos que nunca deben salir al cliente', () => {
  const prohibidos = ['actualizadoEn', 'passwordHash', 'representacionVerificadaPorId', 'cerradoPorUsuarioId', 'usuarioId', 'creadoPorId', 'hashContenido'];

  it('ninguna respuesta incluye campos internos', () => {
    const resultados = [
      UsuarioRespuesta.desde({ id: 'u', email: 'e', nombre: 'n', rol: 'DISENO' as any, activo: true, creadoEn: ahora }),
      ClienteDetalleRespuesta.desde(filaCliente),
      PedidoDetalleRespuesta.desde(filaPedido),
      CierreBloqueRespuesta.desde({ versionId: 'v', bloques: [filaBloque] }),
    ];

    for (const resultado of resultados) {
      const texto = JSON.stringify(resultado);
      for (const campo of prohibidos) expect(texto).not.toContain(`"${campo}"`);
    }
  });

  it('el dinero se serializa como texto con dos decimales', () => {
    const tarifa = TarifaRespuesta.desde({ id: 'a', tipo: 'PRODUCTO', concepto: 'c', base: 'PRENDA' as BaseTarifa, valor: '150', vigenteDesde: ahora, vigenteHasta: null, activo: true, nota: null });

    expect(tarifa.valor).toBe('150.00');
  });

  it('las fechas se serializan en ISO 8601 UTC', () => {
    expect(ContactoRespuesta.desde(filaContacto).creadoEn).toBe('2026-10-21T14:00:00.000Z');
  });
});
