import { ApiProperty } from '@nestjs/swagger';
import { OrigenCambio, Prisma, RegistroCambio } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type RegistroFila = Pick<RegistroCambio, 'id' | 'pedidoId' | 'entidad' | 'entidadId' | 'campo' | 'valorAnterior' | 'valorNuevo' | 'motivo' | 'origen' | 'creadoEn'> & { autorUsuario: { nombre: string } | null };

export class RegistroCambioRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() entidad: string;
  @ApiProperty() entidadId: string;
  @ApiProperty({ nullable: true }) campo: string | null;
  @ApiProperty({ nullable: true, description: 'JSON libre con el valor previo' }) valorAnterior: Prisma.JsonValue | null;
  @ApiProperty({ nullable: true, description: 'JSON libre con el valor posterior' }) valorNuevo: Prisma.JsonValue | null;
  @ApiProperty({ nullable: true }) motivo: string | null;
  @ApiProperty({ enum: OrigenCambio }) origen: OrigenCambio;
  @ApiProperty({ nullable: true }) autorNombre: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;

  static desde(fila: RegistroFila): RegistroCambioRespuesta {
    return { id: fila.id, pedidoId: fila.pedidoId, entidad: fila.entidad, entidadId: fila.entidadId, campo: fila.campo, valorAnterior: fila.valorAnterior, valorNuevo: fila.valorNuevo, motivo: fila.motivo, origen: fila.origen, autorNombre: fila.autorUsuario?.nombre ?? null, creadoEn: aIso(fila.creadoEn)! };
  }
}
