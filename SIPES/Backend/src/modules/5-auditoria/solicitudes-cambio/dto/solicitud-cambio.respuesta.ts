import { ApiProperty } from '@nestjs/swagger';
import { EstadoSolicitudCambio, SolicitudCambio } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type SolicitudFila = Pick<SolicitudCambio, 'id' | 'pedidoId' | 'prendaId' | 'descripcion' | 'solicitanteNombre' | 'estado' | 'creadoEn' | 'atendidoEn'> & {
  prenda: { id: string; numero: string | null; nombreEnPrenda: string | null } | null;
  solicitadoPor: { nombre: string };
  atendidoPor: { nombre: string } | null;
};

export class PrendaDeSolicitudRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ nullable: true }) numero: string | null;
  @ApiProperty({ nullable: true }) nombreEnPrenda: string | null;
}

export class SolicitudCambioRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty({ nullable: true }) prendaId: string | null;
  @ApiProperty({ type: PrendaDeSolicitudRespuesta, nullable: true }) prenda: PrendaDeSolicitudRespuesta | null;
  @ApiProperty() descripcion: string;
  @ApiProperty() solicitanteNombre: string;
  @ApiProperty({ enum: EstadoSolicitudCambio }) estado: EstadoSolicitudCambio;
  @ApiProperty() registradoPorNombre: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ nullable: true }) atendidoPorNombre: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) atendidoEn: string | null;

  static desde(fila: SolicitudFila): SolicitudCambioRespuesta {
    return { id: fila.id, pedidoId: fila.pedidoId, prendaId: fila.prendaId, prenda: fila.prenda ? { ...fila.prenda } : null, descripcion: fila.descripcion, solicitanteNombre: fila.solicitanteNombre, estado: fila.estado, registradoPorNombre: fila.solicitadoPor.nombre, creadoEn: aIso(fila.creadoEn)!, atendidoPorNombre: fila.atendidoPor?.nombre ?? null, atendidoEn: aIso(fila.atendidoEn) };
  }
}
