import 'reflect-metadata';
import { CanalFirmaConfirmacion, EstadoPreparacionProduccion, EstadoProforma, MedioPago, ModalidadEntrega, OrigenCambio, TipoDocumentoComercial, TipoItemProforma, TipoNotificacion } from '@prisma/client';
import { ConfirmacionPedidoRespuesta, EnlaceArchivoComercialRespuesta, PagoConResumenRespuesta, PagoRespuesta, ProformaRespuesta, ResumenComercialRespuesta } from './1-nucleo-comercial/comercial/dto/comercial.respuesta';
import { DatosEntregaRespuesta } from './1-nucleo-comercial/entrega/dto/entrega.respuesta';
import { NotificacionRespuesta, NotificacionesMarcadasRespuesta } from './5-auditoria/notificaciones/dto/notificacion.respuesta';
import { SolicitudCambioRespuesta } from './5-auditoria/solicitudes-cambio/dto/solicitud-cambio.respuesta';
import { RegistroCambioRespuesta } from './5-auditoria/auditoria/dto/registro-cambio.respuesta';
import { EnlacePreviewPreparacionRespuesta, PreparacionRespuesta } from './4-taller-produccion/preparacion/dto/preparacion.respuesta';
import { ProduccionPedidoRespuesta } from './4-taller-produccion/produccion/produccion.respuesta';
import { EnlacePreviewNestingRespuesta, NestingRespuesta } from './4-taller-produccion/nesting/dto/nesting.respuesta';

const ahora = new Date('2026-10-23T15:00:00.000Z');
function documentadas(clase: Function): string[] { const propiedades: string[] = Reflect.getMetadata('swagger/apiModelPropertiesArray', clase.prototype) ?? []; return propiedades.map((propiedad) => propiedad.replace(/^:/, '')).sort(); }
function esperarContrato(clase: Function, resultado: object) { expect(Object.keys(resultado).sort()).toEqual(documentadas(clase)); }

const item = { id: 'item_1', proformaId: 'pro_1', tipo: 'PRODUCTO' as TipoItemProforma, descripcionCongelada: 'Camiseta', cantidad: 10, precioUnitario: '21.5', subtotal: '215', tarifaId: 'tar_1', valorTarifaCongelado: '21.5', orden: 0 };
const proforma = { id: 'pro_1', pedidoId: 'ped_1', version: 1, estado: 'FIRMADA' as EstadoProforma, tipo: 'CONFIRMACION' as TipoDocumentoComercial, subtotal: '215', porcentajeAdelanto: '50', montoAdelantoRequerido: '107.5', adelantoExigido: '107.5', canalFirma: 'BOTON' as CanalFirmaConfirmacion, firmadoPorNombre: 'Juan Pérez', firmadoPorTelefono: '999888777', firmadoPorDni: '12345678', creadoEn: ahora, emitidaEn: ahora, confirmadaEn: ahora, reemplazaAId: null, items: [item], versionBloqueDiseno: { id: 'vd_1', numero: 1 }, versionBloqueLista: { id: 'vl_1', numero: 1 } };
const documentoActivo = { id: 'pro_1', version: 1, estado: 'FIRMADA' as EstadoProforma, subtotal: '215', porcentajeAdelanto: '50', montoAdelantoRequerido: '107.5', adelantoExigido: '107.5' };
const resumen = { pedidoId: 'ped_1', estadoPedido: 'EN_DISENO', confirmacionActiva: documentoActivo, proformaActiva: null, pagado: '107.5', saldo: '107.5', adelantoRequerido: '107.5', adelantoPendiente: '0', adelantoCompleto: true, excedente: '0', comercialCerrado: false };
const pago = { id: 'pag_1', pedidoId: 'ped_1', proformaId: 'pro_1', monto: '107.5', medio: 'TRANSFERENCIA' as MedioPago, numeroOperacion: '123', fechaPago: ahora, notas: null, anulaAPagoId: null, motivoAnulacion: null, creadoEn: ahora, registradoPor: { nombre: 'Ana' }, proforma: { id: 'pro_1', version: 1 }, anulacion: null, anulado: false };

describe('contratos de respuesta de BK3', () => {
  it('Comercial', () => {
    esperarContrato(ProformaRespuesta, ProformaRespuesta.desde(proforma));
    esperarContrato(ConfirmacionPedidoRespuesta, ConfirmacionPedidoRespuesta.desde(proforma));
    esperarContrato(ResumenComercialRespuesta, ResumenComercialRespuesta.desde(resumen));
    esperarContrato(PagoRespuesta, PagoRespuesta.desde(pago));
    esperarContrato(PagoConResumenRespuesta, PagoConResumenRespuesta.desde({ pago, resumen }));
    esperarContrato(EnlaceArchivoComercialRespuesta, EnlaceArchivoComercialRespuesta.desde({ url: 'https://firmada', expiraEnSegundos: 120 }));
  });

  it('Entrega', () => {
    esperarContrato(DatosEntregaRespuesta, DatosEntregaRespuesta.desde({ id: 'ent_1', pedidoId: 'ped_1', modalidad: 'ENVIO_PROVINCIA' as ModalidadEntrega, nombreCompleto: 'Juan', dni: '12345678', celular: '999', ciudad: 'Lima', distrito: null, departamento: null, provincia: null, agenciaDestino: null, agencia: 'A', direccion: 'Av. Principal 100', referencia: 'R', correo: 'a@b.com', codigoRecojo: '1212', entregadoAgenciaEn: null, entregadoAgenciaPorId: null, costoEnvio: null, pagoEnvio: null, numeroGuia: 'G-77', claveEntregadaEn: ahora }));
  });

  it('Notificaciones, solicitudes y auditoría', () => {
    esperarContrato(NotificacionRespuesta, NotificacionRespuesta.desde({ id: 'not_1', pedidoId: 'ped_1', tipo: 'BLOQUE_REABIERTO' as TipoNotificacion, entidad: 'Pedido', entidadId: 'ped_1', mensaje: 'Aviso', creadaEn: ahora, leidaEn: null, pedido: { id: 'ped_1', codigo: 'SUB-1' } }));
    esperarContrato(NotificacionesMarcadasRespuesta, NotificacionesMarcadasRespuesta.desde({ marcadas: 2 }));
    esperarContrato(SolicitudCambioRespuesta, SolicitudCambioRespuesta.desde({ id: 'sol_1', pedidoId: 'ped_1', prendaId: 'pre_1', descripcion: 'Cambiar dorsal', solicitanteNombre: 'Cliente', estado: 'ABIERTA', creadoEn: ahora, atendidoEn: null, prenda: { id: 'pre_1', numero: '10', nombreEnPrenda: 'JUAN' }, solicitadoPor: { nombre: 'Ana' }, atendidoPor: null }));
    esperarContrato(RegistroCambioRespuesta, RegistroCambioRespuesta.desde({ id: 'reg_1', pedidoId: 'ped_1', entidad: 'Prenda', entidadId: 'pre_1', campo: 'numero', valorAnterior: '10', valorNuevo: '11', motivo: null, origen: 'USUARIO' as OrigenCambio, creadoEn: ahora, autorUsuario: { nombre: 'Ana' } }));
  });

  it('Preparación', () => {
    const fila = { id: 'prep_1', pedidoId: 'ped_1', numero: 1, formato: 'LEGADO', estado: 'BORRADOR' as EstadoPreparacionProduccion, creadoEn: ahora, enviadoEn: null, revisadoEn: null, comentarioRevision: null, heredaDeId: null, versionBloqueDiseno: { id: 'vd_1', numero: 1 }, versionBloqueLista: { id: 'vl_1', numero: 1 }, detalles: [{ id: 'det_1', preparacionProduccionId: 'prep_1', disenoId: 'dis_1', telaValorId: 'tel_1', anchoCm: 180, largoCm: 200, diseno: { id: 'dis_1', nombre: 'Principal' }, telaValor: { id: 'tel_1', codigo: 'DRY', etiqueta: 'Dry Fit' } }], partes: [], disenosPendientes: [] };
    esperarContrato(PreparacionRespuesta, PreparacionRespuesta.desde(fila));
    esperarContrato(EnlacePreviewPreparacionRespuesta, EnlacePreviewPreparacionRespuesta.desde({ url: 'https://firmada', expiraEnSegundos: 120 }));
  });

  it('Producción', () => {
    esperarContrato(ProduccionPedidoRespuesta, ProduccionPedidoRespuesta.desde({ pedidoId: 'ped_1', estadoPedido: 'EN_PRODUCCION', control: { id: 'con_1', pedidoId: 'ped_1', iniciadoEn: ahora, finalizadoEn: null, iniciadoPor: { id: 'usr_1', nombre: 'Luis' }, finalizadoPor: null } }));
  });

  it('Nesting', () => {
    const fila = { id: 'nes_1', codigo: 'N-1', telaId: 'tel_1', anchoImpresionCm: 180, largoTotalCm: 200, imagenPreviewUrl: 'storage://privado', creadoEn: ahora, tela: { id: 'tel_1', codigo: 'DRY', etiqueta: 'Dry Fit' }, partes: [{ id: 'np_1', nestingId: 'nes_1', pedidoId: 'ped_1', preparacionProduccionDetalleId: 'det_1', preparacionParteId: null, preparacionParte: null, numeroParte: 1, anchoCm: 100, largoCm: 100, esRib: false, pedido: { id: 'ped_1', codigo: 'SUB-1' }, preparacionProduccionDetalle: { id: 'det_1', disenoId: 'dis_1', diseno: { id: 'dis_1', nombre: 'Principal' } } }], areaPartesCm2: 10000, consumoPorPedido: [{ pedidoId: 'ped_1', pedidoCodigo: 'SUB-1', partes: 1, areaCm2: 10000, largoProporcionalCm: 200 }] };
    esperarContrato(NestingRespuesta, NestingRespuesta.desde(fila));
    esperarContrato(EnlacePreviewNestingRespuesta, EnlacePreviewNestingRespuesta.desde({ url: 'https://firmada', expiraEnSegundos: 120 }));
  });
});

describe('seguridad y formatos de BK3', () => {
  it('serializa dinero con dos decimales', () => {
    const salida = ProformaRespuesta.desde(proforma);
    expect(salida.subtotal).toMatch(/^\-?\d+\.\d{2}$/);
    expect(salida.porcentajeAdelanto).toBe('50.00');
    expect(salida.items[0].precioUnitario).toBe('21.50');
    expect(PagoRespuesta.desde(pago).monto).toBe('107.50');
  });

  it('no expone campos internos ni referencias privadas', () => {
    const texto = JSON.stringify([ProformaRespuesta.desde(proforma), PagoRespuesta.desde(pago)]);
    for (const campo of ['creadoPorId', 'registradoPorId', 'pdfGeneradoUrl', 'pdfFirmadoUrl', 'comprobanteUrl', 'storage://', 'actualizadoEn']) expect(texto).not.toContain(campo);
  });

  it('avisa si hay archivos sin exponer su referencia privada', () => {
    const sinArchivos = ProformaRespuesta.desde({ ...proforma, pdfGeneradoUrl: null, pdfFirmadoUrl: null });
    expect([sinArchivos.tienePdf, sinArchivos.tienePdfFirmado]).toEqual([false, false]);
    const emitida = ProformaRespuesta.desde({ ...proforma, pdfGeneradoUrl: 'storage://sipes-proformas/p/1.pdf', pdfFirmadoUrl: null });
    expect([emitida.tienePdf, emitida.tienePdfFirmado]).toEqual([true, false]);
    const firmada = ProformaRespuesta.desde({ ...proforma, pdfGeneradoUrl: 'storage://sipes-proformas/p/1.pdf', pdfFirmadoUrl: 'storage://sipes-proformas/p/2.pdf' });
    expect([firmada.tienePdf, firmada.tienePdfFirmado]).toEqual([true, true]);
    expect([sinArchivos.tipoEvidencia, firmada.tipoEvidencia]).toEqual([null, 'PDF']);
    const conCaptura = ProformaRespuesta.desde({ ...proforma, pdfFirmadoUrl: 'storage://sipes-proformas/p/captura.png' });
    expect(conCaptura.tipoEvidencia).toBe('IMAGEN');
    expect(PagoRespuesta.desde({ ...pago, comprobanteUrl: null }).tieneComprobante).toBe(false);
    const conComprobante = PagoRespuesta.desde({ ...pago, comprobanteUrl: 'storage://sipes-proformas/p/c.png' });
    expect(conComprobante.tieneComprobante).toBe(true);
    expect(JSON.stringify([firmada, conComprobante])).not.toContain('storage://');
  });

  it('serializa fechas en ISO UTC', () => { expect(ProformaRespuesta.desde(proforma).creadoEn).toBe('2026-10-23T15:00:00.000Z'); });
});
