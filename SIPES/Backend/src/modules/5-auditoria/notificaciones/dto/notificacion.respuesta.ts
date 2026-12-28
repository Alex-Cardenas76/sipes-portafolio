import { ApiProperty } from '@nestjs/swagger';
import { Notificacion, TipoNotificacion } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type NotificacionFila = Pick<Notificacion, 'id' | 'pedidoId' | 'tipo' | 'entidad' | 'entidadId' | 'mensaje' | 'creadaEn' | 'leidaEn'> & { pedido: { id: string; codigo: string } };

export class PedidoDeNotificacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() codigo: string;
}

export class NotificacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty({ enum: TipoNotificacion }) tipo: TipoNotificacion;
  @ApiProperty({ nullable: true }) entidad: string | null;
  @ApiProperty({ nullable: true }) entidadId: string | null;
  @ApiProperty() mensaje: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadaEn: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) leidaEn: string | null;
  @ApiProperty({ type: PedidoDeNotificacionRespuesta }) pedido: PedidoDeNotificacionRespuesta;
  static desde(fila: NotificacionFila): NotificacionRespuesta { return { id: fila.id, pedidoId: fila.pedidoId, tipo: fila.tipo, entidad: fila.entidad, entidadId: fila.entidadId, mensaje: fila.mensaje, creadaEn: aIso(fila.creadaEn)!, leidaEn: aIso(fila.leidaEn), pedido: { ...fila.pedido } }; }
}

export class NotificacionesMarcadasRespuesta {
  @ApiProperty() marcadas: number;
  static desde(fila: NotificacionesMarcadasRespuesta): NotificacionesMarcadasRespuesta { return { marcadas: fila.marcadas }; }
}

export class PreparacionDisponibleRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() codigo: string;
  @ApiProperty({ nullable: true }) nombreProyecto: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) fechaCompromiso: string | null;

  static desde(fila: { id: string; codigo: string; nombreProyecto: string | null; fechaCompromiso: Date | null }): PreparacionDisponibleRespuesta {
    return { id: fila.id, codigo: fila.codigo, nombreProyecto: fila.nombreProyecto, fechaCompromiso: aIso(fila.fechaCompromiso) };
  }
}

export class PreparacionTomadaRespuesta {
  @ApiProperty() pedidoId: string;
}