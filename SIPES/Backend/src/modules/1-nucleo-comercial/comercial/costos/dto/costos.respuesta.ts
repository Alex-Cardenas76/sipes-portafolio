import { ApiProperty } from '@nestjs/swagger';
import { EstadoCostos, OrigenItemCosto, TipoItemCosto } from '@prisma/client';
import { aDinero, aIso } from '../../../../../core/dto/respuestas-comunes';
import { DesgloseItemRespuesta, SnapshotProformaRespuesta } from '../../dto/comercial.respuesta';
import { CostosConDetalle } from '../costos-comun';

type ItemFila = CostosConDetalle['items'][number];

export const AVISO_COSTOS_RECALCULADOS = 'Los datos del pedido cambiaron. Revisa los costos antes de continuar';

export class CostosItemRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ enum: OrigenItemCosto, description: 'SISTEMA: lo calculó el sistema. AJUSTE: lo agregó Recepción' }) origen: OrigenItemCosto;
  @ApiProperty({ enum: TipoItemCosto }) tipo: TipoItemCosto;
  @ApiProperty() descripcion: string;
  @ApiProperty() cantidad: number;
  @ApiProperty({ nullable: true, example: '25.00', description: 'Precio que calculó el sistema; nulo en los ajustes agregados a mano' }) precioCalculado: string | null;
  @ApiProperty({ example: '25.00', description: 'Precio acordado, el que se cobra' }) precioUnitario: string;
  @ApiProperty({ example: '250.00', description: 'Importe de la línea; negativo en los descuentos' }) subtotal: string;
  @ApiProperty({ nullable: true }) tarifaId: string | null;
  @ApiProperty({ type: [DesgloseItemRespuesta], nullable: true }) desglose: DesgloseItemRespuesta[] | null;
  @ApiProperty() orden: number;
  @ApiProperty({ description: 'Verdadero cuando Recepción debe decidir si mantiene, edita o quita el ajuste' }) pendienteRevision: boolean;
  @ApiProperty({ nullable: true, example: '30.00', description: 'Precio acordado antes del último recálculo, para compararlo con el nuevo calculado' }) precioAnterior: string | null;
  @ApiProperty({ nullable: true }) motivo: string | null;
  @ApiProperty({ nullable: true }) modificadoPorNombre: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) modificadoEn: string | null;

  static desde(fila: ItemFila): CostosItemRespuesta {
    return {
      id: fila.id,
      origen: fila.origen,
      tipo: fila.tipo,
      descripcion: fila.descripcion,
      cantidad: fila.cantidad,
      precioCalculado: fila.precioCalculado === null ? null : aDinero(fila.precioCalculado),
      precioUnitario: aDinero(fila.precioUnitario),
      subtotal: aDinero(fila.subtotal),
      tarifaId: fila.tarifaId,
      desglose: Array.isArray(fila.desglose) ? (fila.desglose as unknown as DesgloseItemRespuesta[]).map(({ etiqueta, cantidad }) => ({ etiqueta, cantidad })) : null,
      orden: fila.orden,
      pendienteRevision: fila.pendienteRevision,
      precioAnterior: fila.precioAnterior === null ? null : aDinero(fila.precioAnterior),
      motivo: fila.motivo,
      modificadoPorNombre: fila.modificadoPor?.nombre ?? null,
      modificadoEn: aIso(fila.modificadoEn),
    };
  }
}

export class CostosPedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() version: number;
  @ApiProperty({ enum: EstadoCostos, description: 'BORRADOR se edita; CONFIRMADO ya lo revisó Recepción; REEMPLAZADO quedó en el historial' }) estado: EstadoCostos;
  @ApiProperty({ type: SnapshotProformaRespuesta }) cierreDiseno: SnapshotProformaRespuesta;
  @ApiProperty({ type: SnapshotProformaRespuesta }) cierreLista: SnapshotProformaRespuesta;
  @ApiProperty({ example: '1000.00' }) subtotal: string;
  @ApiProperty({ example: '50.00' }) porcentajeAdelanto: string;
  @ApiProperty({ example: '500.00' }) montoAdelantoRequerido: string;
  @ApiProperty({ type: [String], description: 'Advertencias del cálculo que Recepción debe revisar antes de confirmar' }) advertencias: string[];
  @ApiProperty({ description: 'Verdadero si hay ajustes pendientes de revisión; mientras haya no se pueden confirmar los costos' }) requiereRevision: boolean;
  @ApiProperty({ nullable: true }) reemplazaAId: string | null;
  @ApiProperty({ nullable: true, description: 'Nulo cuando el sistema calculó los costos al cerrar Lista y Diseño' }) creadoPorNombre: string | null;
  @ApiProperty({ nullable: true, description: 'Aviso para Recepción mientras la versión recalculada tras una reapertura sigue en BORRADOR' }) aviso: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ nullable: true }) confirmadoPorNombre: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) confirmadoEn: string | null;
  @ApiProperty({ type: [CostosItemRespuesta] }) items: CostosItemRespuesta[];

  static desde(fila: CostosConDetalle): CostosPedidoRespuesta {
    return {
      id: fila.id,
      pedidoId: fila.pedidoId,
      version: fila.version,
      estado: fila.estado,
      cierreDiseno: { ...fila.versionBloqueDiseno },
      cierreLista: { ...fila.versionBloqueLista },
      subtotal: aDinero(fila.subtotal),
      porcentajeAdelanto: aDinero(fila.porcentajeAdelanto),
      montoAdelantoRequerido: aDinero(fila.montoAdelantoRequerido),
      advertencias: Array.isArray(fila.advertencias) ? (fila.advertencias as string[]) : [],
      requiereRevision: fila.items.some((item) => item.pendienteRevision),
      reemplazaAId: fila.reemplazaAId,
      creadoPorNombre: fila.creadoPor?.nombre ?? null,
      aviso: fila.estado === EstadoCostos.BORRADOR && fila.reemplazaAId ? AVISO_COSTOS_RECALCULADOS : null,
      creadoEn: aIso(fila.creadoEn)!,
      confirmadoPorNombre: fila.confirmadoPor?.nombre ?? null,
      confirmadoEn: aIso(fila.confirmadoEn),
      items: fila.items.map((item) => CostosItemRespuesta.desde(item)),
    };
  }
}
