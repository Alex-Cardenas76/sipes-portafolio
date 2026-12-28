import { ApiProperty } from '@nestjs/swagger';
import { CanalAceptacion, CanalFirmaConfirmacion, EstadoProforma, MedioPago, TipoDocumentoComercial, TipoItemProforma } from '@prisma/client';
import { aDinero, aIso } from '../../../../core/dto/respuestas-comunes';
import { TipoEvidencia, tipoEvidencia } from '../tipo-evidencia';

type Monetario = { toString(): string } | number | string;
type ItemFila = { id: string; proformaId: string; tipo: TipoItemProforma; descripcionCongelada: string; cantidad: number; precioUnitario: Monetario; subtotal: Monetario; tarifaId: string | null; valorTarifaCongelado: Monetario | null; orden: number; desglose?: unknown };
type ProformaFila = { id: string; pedidoId: string; version: number; estado: EstadoProforma; tipo: TipoDocumentoComercial; subtotal: Monetario; porcentajeAdelanto: Monetario; montoAdelantoRequerido: Monetario; adelantoExigido: Monetario; canalFirma?: CanalFirmaConfirmacion | null; firmadoPorNombre?: string | null; firmadoPorTelefono?: string | null; firmadoPorDni?: string | null; creadoEn: Date; emitidaEn: Date | null; confirmadaEn: Date | null; reemplazaAId: string | null; fechaAceptacion?: Date | null; canalAceptacion?: CanalAceptacion | null; costos?: { id: string; version: number } | null; pdfGeneradoUrl?: string | null; pdfFirmadoUrl?: string | null; numeroCotizacion?: number | null; items: ItemFila[]; versionBloqueDiseno: { id: string; numero: number }; versionBloqueLista: { id: string; numero: number } };
type PagoFila = { id: string; pedidoId: string; proformaId: string; monto: Monetario; medio: MedioPago; numeroOperacion: string | null; fechaPago: Date; notas: string | null; anulaAPagoId: string | null; motivoAnulacion: string | null; creadoEn: Date; comprobanteUrl?: string | null; registradoPor?: { nombre: string }; proforma?: { id: string; version: number }; anulacion?: { id: string; motivoAnulacion: string | null; fechaPago: Date; registradoPor: { nombre: string } } | null; anulado?: boolean };

export class SnapshotProformaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() numero: number;
}

export class DesgloseItemRespuesta {
  @ApiProperty({ example: 'XL' }) etiqueta: string;
  @ApiProperty({ example: 6 }) cantidad: number;
}

export class ProformaItemRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() proformaId: string;
  @ApiProperty({ enum: TipoItemProforma }) tipo: TipoItemProforma;
  @ApiProperty() descripcion: string;
  @ApiProperty() cantidad: number;
  @ApiProperty({ example: '25.00' }) precioUnitario: string;
  @ApiProperty({ example: '250.00' }) subtotal: string;
  @ApiProperty({ nullable: true }) tarifaId: string | null;
  @ApiProperty({ nullable: true, example: '25.00' }) valorTarifaCongelado: string | null;
  @ApiProperty() orden: number;
  @ApiProperty({ type: [DesgloseItemRespuesta], nullable: true, description: 'Detalle bajo la línea: tallas de un producto o productos de un recargo de talla' }) desglose: DesgloseItemRespuesta[] | null;
  static desde(fila: ItemFila): ProformaItemRespuesta { return { id: fila.id, proformaId: fila.proformaId, tipo: fila.tipo, descripcion: fila.descripcionCongelada, cantidad: fila.cantidad, precioUnitario: aDinero(fila.precioUnitario), subtotal: aDinero(fila.subtotal), tarifaId: fila.tarifaId, valorTarifaCongelado: fila.valorTarifaCongelado === null ? null : aDinero(fila.valorTarifaCongelado), orden: fila.orden, desglose: Array.isArray(fila.desglose) ? (fila.desglose as DesgloseItemRespuesta[]).map(({ etiqueta, cantidad }) => ({ etiqueta, cantidad })) : null }; }
}

export class ProformaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() version: number;
  @ApiProperty({ enum: EstadoProforma }) estado: EstadoProforma;
  @ApiProperty({ enum: TipoDocumentoComercial, description: 'La confirmación es el documento que firma el cliente; la proforma es opcional y no se firma' }) tipo: TipoDocumentoComercial;
  @ApiProperty({ nullable: true, description: 'Correlativo global de cotización de una proforma; se asigna al emitir. La confirmación no lleva número' }) numeroCotizacion: number | null;
  @ApiProperty({ type: SnapshotProformaRespuesta }) cierreDiseno: SnapshotProformaRespuesta;
  @ApiProperty({ type: SnapshotProformaRespuesta }) cierreLista: SnapshotProformaRespuesta;
  @ApiProperty({ example: '1000.00' }) subtotal: string;
  @ApiProperty({ example: '50.00' }) porcentajeAdelanto: string;
  @ApiProperty({ example: '500.00' }) montoAdelantoRequerido: string;
  @ApiProperty({ example: '500.00', description: 'Monto que se exige pagar para avanzar; puede ser menor al adelanto del documento cuando el adelanto de la confirmación anterior ya estaba cubierto' }) adelantoExigido: string;
  @ApiProperty({ enum: CanalFirmaConfirmacion, nullable: true }) canalFirma: CanalFirmaConfirmacion | null;
  @ApiProperty({ nullable: true, description: 'Cliente que aceptó la confirmación' }) firmadoPorNombre: string | null;
  @ApiProperty({ nullable: true, description: 'Teléfono del cliente que aceptó la confirmación' }) firmadoPorTelefono: string | null;
  @ApiProperty({ nullable: true, example: '12345678', description: 'DNI del cliente que aceptó la confirmación; las firmas anteriores al 2026-11-10 no lo tienen' }) firmadoPorDni: string | null;
  @ApiProperty({ nullable: true }) reemplazaAId: string | null;
  @ApiProperty({ nullable: true, description: 'Versión de costos de la que salen los importes del documento' }) costos: { id: string; version: number } | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Fecha en que el cliente aceptó, que informa Recepción; es distinta de confirmadaEn, que es cuando se registró' }) fechaAceptacion: string | null;
  @ApiProperty({ enum: CanalAceptacion, nullable: true, description: 'Medio por el que el cliente aceptó' }) canalAceptacion: CanalAceptacion | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) emitidaEn: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) confirmadaEn: string | null;
  @ApiProperty({ description: 'Verdadero si ya se generó el PDF; se descarga con GET /api/proformas/:id/pdf si tipo es PROFORMA o con GET /api/confirmaciones/:id/pdf si es CONFIRMACION' }) tienePdf: boolean;
  @ApiProperty({ description: 'Verdadero si ya se subió el PDF firmado; se descarga con la misma ruta pdf del documento y ?firmada=true' }) tienePdfFirmado: boolean;
  @ApiProperty({ enum: ['PDF', 'IMAGEN'], nullable: true, description: 'Formato del archivo de evidencia de aceptación; null si no hay archivo' }) tipoEvidencia: TipoEvidencia | null;
  @ApiProperty({ type: [ProformaItemRespuesta] }) items: ProformaItemRespuesta[];
  static desde(fila: ProformaFila): ProformaRespuesta { return { id: fila.id, pedidoId: fila.pedidoId, version: fila.version, estado: fila.estado, tipo: fila.tipo, numeroCotizacion: fila.numeroCotizacion ?? null, cierreDiseno: { ...fila.versionBloqueDiseno }, cierreLista: { ...fila.versionBloqueLista }, subtotal: aDinero(fila.subtotal), porcentajeAdelanto: aDinero(fila.porcentajeAdelanto), montoAdelantoRequerido: aDinero(fila.montoAdelantoRequerido), adelantoExigido: aDinero(fila.adelantoExigido), canalFirma: fila.canalFirma ?? null, firmadoPorNombre: fila.firmadoPorNombre ?? null, firmadoPorTelefono: fila.firmadoPorTelefono ?? null, firmadoPorDni: fila.firmadoPorDni ?? null, tienePdf: Boolean(fila.pdfGeneradoUrl), tienePdfFirmado: Boolean(fila.pdfFirmadoUrl), tipoEvidencia: tipoEvidencia(fila.pdfFirmadoUrl), reemplazaAId: fila.reemplazaAId, costos: fila.costos ? { id: fila.costos.id, version: fila.costos.version } : null, fechaAceptacion: aIso(fila.fechaAceptacion ?? null), canalAceptacion: fila.canalAceptacion ?? null, creadoEn: aIso(fila.creadoEn)!, emitidaEn: aIso(fila.emitidaEn), confirmadaEn: aIso(fila.confirmadaEn), items: fila.items.map((item) => ProformaItemRespuesta.desde(item)) }; }
}

export class ConfirmacionPedidoRespuesta extends ProformaRespuesta {}

export class ProformaActivaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() version: number;
  @ApiProperty({ enum: EstadoProforma }) estado: EstadoProforma;
  @ApiProperty() subtotal: string;
  @ApiProperty() porcentajeAdelanto: string;
  @ApiProperty() montoAdelantoRequerido: string;
  @ApiProperty({ description: 'Monto que se exige pagar para avanzar de etapa' }) adelantoExigido: string;
  static desde(fila: { id: string; version: number; estado: EstadoProforma; subtotal: Monetario; porcentajeAdelanto: Monetario; montoAdelantoRequerido: Monetario; adelantoExigido: Monetario }): ProformaActivaRespuesta { return { id: fila.id, version: fila.version, estado: fila.estado, subtotal: aDinero(fila.subtotal), porcentajeAdelanto: aDinero(fila.porcentajeAdelanto), montoAdelantoRequerido: aDinero(fila.montoAdelantoRequerido), adelantoExigido: aDinero(fila.adelantoExigido) }; }
}

export class ResumenComercialRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty() estadoPedido: string;
  @ApiProperty({ type: ProformaActivaRespuesta, nullable: true, description: 'Confirmación firmada o en curso: es el documento contra el que se registran los pagos' }) confirmacionActiva: ProformaActivaRespuesta | null;
  @ApiProperty({ type: ProformaActivaRespuesta, nullable: true, description: 'Proforma opcional activa; no condiciona pagos ni avance' }) proformaActiva: ProformaActivaRespuesta | null;
  @ApiProperty() pagado: string;
  @ApiProperty({ nullable: true, description: 'Lo que falta para cubrir el total de la confirmación activa; lo pagado por encima del adelanto ya está descontado. Nunca negativo' }) saldo: string | null;
  @ApiProperty({ nullable: true, description: 'Adelanto que exige la confirmación activa (el porcentaje de su total); null sin confirmación activa' }) adelantoRequerido: string | null;
  @ApiProperty({ nullable: true, description: 'Lo que falta para completar el adelanto requerido contando todos los pagos del pedido, también los de confirmaciones anteriores' }) adelantoPendiente: string | null;
  @ApiProperty() adelantoCompleto: boolean;
  @ApiProperty({ nullable: true, description: 'Lo pagado por encima del total, por ejemplo si el total bajó con una confirmación nueva. Los pagos se conservan y Administración resuelve la diferencia' }) excedente: string | null;
  @ApiProperty() comercialCerrado: boolean;
  static desde(fila: { pedidoId: string; estadoPedido: string; confirmacionActiva: Parameters<typeof ProformaActivaRespuesta.desde>[0] | null; proformaActiva: Parameters<typeof ProformaActivaRespuesta.desde>[0] | null; pagado: Monetario; saldo: Monetario | null; adelantoRequerido: Monetario | null; adelantoPendiente: Monetario | null; adelantoCompleto: boolean; excedente: Monetario | null; comercialCerrado: boolean }): ResumenComercialRespuesta { return { pedidoId: fila.pedidoId, estadoPedido: fila.estadoPedido, confirmacionActiva: fila.confirmacionActiva ? ProformaActivaRespuesta.desde(fila.confirmacionActiva) : null, proformaActiva: fila.proformaActiva ? ProformaActivaRespuesta.desde(fila.proformaActiva) : null, pagado: aDinero(fila.pagado), saldo: fila.saldo === null ? null : aDinero(fila.saldo), adelantoRequerido: fila.adelantoRequerido === null ? null : aDinero(fila.adelantoRequerido), adelantoPendiente: fila.adelantoPendiente === null ? null : aDinero(fila.adelantoPendiente), adelantoCompleto: fila.adelantoCompleto, excedente: fila.excedente === null ? null : aDinero(fila.excedente), comercialCerrado: fila.comercialCerrado }; }
}

export class AnulacionPagoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ nullable: true }) motivo: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) fechaPago: string;
  @ApiProperty() registradoPorNombre: string;
}

export class PagoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() proformaId: string;
  @ApiProperty({ nullable: true }) proformaVersion: number | null;
  @ApiProperty() monto: string;
  @ApiProperty({ enum: MedioPago }) medio: MedioPago;
  @ApiProperty({ nullable: true }) numeroOperacion: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) fechaPago: string;
  @ApiProperty({ nullable: true }) notas: string | null;
  @ApiProperty({ nullable: true }) anulaAPagoId: string | null;
  @ApiProperty({ nullable: true }) motivoAnulacion: string | null;
  @ApiProperty() registradoPorNombre: string;
  @ApiProperty({ description: 'Verdadero si el pago tiene comprobante; se descarga con GET /api/pedidos/:pedidoId/pagos/:id/comprobante' }) tieneComprobante: boolean;
  @ApiProperty() anulado: boolean;
  @ApiProperty({ type: AnulacionPagoRespuesta, nullable: true }) anulacion: AnulacionPagoRespuesta | null;
  static desde(fila: PagoFila): PagoRespuesta { return { id: fila.id, pedidoId: fila.pedidoId, proformaId: fila.proformaId, proformaVersion: fila.proforma?.version ?? null, monto: aDinero(fila.monto), medio: fila.medio, numeroOperacion: fila.numeroOperacion, fechaPago: aIso(fila.fechaPago)!, notas: fila.notas, anulaAPagoId: fila.anulaAPagoId, motivoAnulacion: fila.motivoAnulacion, registradoPorNombre: fila.registradoPor?.nombre ?? '', tieneComprobante: Boolean(fila.comprobanteUrl), anulado: fila.anulado ?? false, anulacion: fila.anulacion ? { id: fila.anulacion.id, motivo: fila.anulacion.motivoAnulacion, fechaPago: aIso(fila.anulacion.fechaPago)!, registradoPorNombre: fila.anulacion.registradoPor.nombre } : null }; }
}

export class PagoConResumenRespuesta {
  @ApiProperty({ type: PagoRespuesta }) pago: PagoRespuesta;
  @ApiProperty({ type: ResumenComercialRespuesta }) resumen: ResumenComercialRespuesta;
  static desde(fila: { pago: PagoFila | null; resumen: Parameters<typeof ResumenComercialRespuesta.desde>[0] }): PagoConResumenRespuesta { if (!fila.pago) throw new Error('Pago no encontrado tras guardarlo.'); return { pago: PagoRespuesta.desde(fila.pago), resumen: ResumenComercialRespuesta.desde(fila.resumen) }; }
}

export class EnlaceArchivoComercialRespuesta {
  @ApiProperty({ format: 'uri' }) url: string;
  @ApiProperty() expiraEnSegundos: number;
  static desde(fila: EnlaceArchivoComercialRespuesta): EnlaceArchivoComercialRespuesta { return { ...fila }; }
}
