import { ApiProperty } from '@nestjs/swagger';
import { aIso } from '../../../../core/dto/respuestas-comunes';
import { DatosEntrega, ModalidadEntrega } from '@prisma/client';

type EntregaFila = Pick<DatosEntrega, 'id' | 'pedidoId' | 'modalidad' | 'nombreCompleto' | 'dni' | 'celular' | 'departamento' | 'provincia' | 'agenciaDestino' | 'ciudad' | 'distrito' | 'agencia' | 'direccion' | 'referencia' | 'correo' | 'codigoRecojo' | 'entregadoAgenciaEn' | 'entregadoAgenciaPorId' | 'costoEnvio' | 'pagoEnvio'> & {
  numeroGuia: string | null;
  claveEntregadaEn: Date | null;
};

export class DatosEntregaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty({ enum: ModalidadEntrega }) modalidad: ModalidadEntrega;
  @ApiProperty({ nullable: true }) nombreCompleto: string | null;
  @ApiProperty({ nullable: true }) dni: string | null;
  @ApiProperty({ nullable: true }) celular: string | null;
  @ApiProperty({ nullable: true }) departamento: string | null;
  @ApiProperty({ nullable: true }) provincia: string | null;
  @ApiProperty({ nullable: true }) agenciaDestino: string | null;
  @ApiProperty({ nullable: true }) ciudad: string | null;
  @ApiProperty({ nullable: true }) distrito: string | null;
  @ApiProperty({ nullable: true }) agencia: string | null;
  @ApiProperty({ nullable: true }) direccion: string | null;
  @ApiProperty({ nullable: true }) referencia: string | null;
  @ApiProperty({ nullable: true }) correo: string | null;
  @ApiProperty({ nullable: true, description: 'Clave que el cliente presenta para retirar; la escribe Recepción' }) codigoRecojo: string | null;
  @ApiProperty({ nullable: true, description: 'Guía de la agencia; se guarda en el pedido' }) numeroGuia: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Momento en que se entregó la clave; null si está retenida' }) claveEntregadaEn: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true }) entregadoAgenciaEn: string | null;
  @ApiProperty({ nullable: true }) entregadoAgenciaPorId: string | null;
  @ApiProperty({ type: Number, nullable: true }) costoEnvio: number | null;
  @ApiProperty({ nullable: true }) pagoEnvio: string | null;

  static desde(fila: EntregaFila): DatosEntregaRespuesta {
    return { id: fila.id, pedidoId: fila.pedidoId, modalidad: fila.modalidad, nombreCompleto: fila.nombreCompleto, dni: fila.dni, celular: fila.celular, departamento: fila.departamento, provincia: fila.provincia, agenciaDestino: fila.agenciaDestino, ciudad: fila.ciudad, distrito: fila.distrito, agencia: fila.agencia, direccion: fila.direccion, referencia: fila.referencia, correo: fila.correo, codigoRecojo: fila.codigoRecojo, numeroGuia: fila.numeroGuia, claveEntregadaEn: aIso(fila.claveEntregadaEn), entregadoAgenciaEn: aIso(fila.entregadoAgenciaEn), entregadoAgenciaPorId: fila.entregadoAgenciaPorId, costoEnvio: fila.costoEnvio === null ? null : Number(fila.costoEnvio), pagoEnvio: fila.pagoEnvio };
  }
}
