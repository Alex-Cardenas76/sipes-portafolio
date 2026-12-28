import { ApiProperty } from '@nestjs/swagger';
import { ControlProduccion, EstadoPedido } from '@prisma/client';
import { aIso } from '../../../core/dto/respuestas-comunes';

type ControlFila = Pick<ControlProduccion, 'id' | 'pedidoId' | 'iniciadoEn' | 'finalizadoEn'> & { iniciadoPor: { id: string; nombre: string } | null; finalizadoPor: { id: string; nombre: string } | null };

export class OperarioProduccionRespuesta { @ApiProperty() id: string; @ApiProperty() nombre: string; }

export class ControlProduccionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty({ type: OperarioProduccionRespuesta, nullable: true }) iniciadoPor: OperarioProduccionRespuesta | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) iniciadoEn: string | null;
  @ApiProperty({ type: OperarioProduccionRespuesta, nullable: true }) finalizadoPor: OperarioProduccionRespuesta | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) finalizadoEn: string | null;
  static desde(fila: ControlFila): ControlProduccionRespuesta { return { id: fila.id, pedidoId: fila.pedidoId, iniciadoPor: fila.iniciadoPor ? { ...fila.iniciadoPor } : null, iniciadoEn: aIso(fila.iniciadoEn), finalizadoPor: fila.finalizadoPor ? { ...fila.finalizadoPor } : null, finalizadoEn: aIso(fila.finalizadoEn) }; }
}

export class ProduccionPedidoRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ enum: EstadoPedido }) estadoPedido: EstadoPedido;
  @ApiProperty({ type: ControlProduccionRespuesta, nullable: true }) control: ControlProduccionRespuesta | null;
  static desde(fila: { pedidoId: string; estadoPedido: EstadoPedido; control: ControlFila | null }): ProduccionPedidoRespuesta { return { pedidoId: fila.pedidoId, estadoPedido: fila.estadoPedido, control: fila.control ? ControlProduccionRespuesta.desde(fila.control) : null }; }
}
