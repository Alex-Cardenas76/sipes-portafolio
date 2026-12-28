import { ApiProperty } from '@nestjs/swagger';
import { Participante } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';
import { PrendaEnGrupoRespuesta } from '../../grupos/dto/grupo.respuesta';

type ParticipanteBasicoFila = Pick<Participante, 'id' | 'grupoId' | 'nombrePersona' | 'creadoEn'>;
type ParticipanteDetalleFila = ParticipanteBasicoFila & {
  grupo?: { id: string; nombre: string; pedidoId: string; tipoProductoId: string; tipoProducto: { codigo: string; nombre: string } };
  prendas: Parameters<typeof PrendaEnGrupoRespuesta.desde>[0][];
};

export class ParticipanteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() grupoId: string;
  @ApiProperty() nombrePersona: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;

  static desde(fila: ParticipanteBasicoFila): ParticipanteRespuesta {
    return { id: fila.id, grupoId: fila.grupoId, nombrePersona: fila.nombrePersona, creadoEn: aIso(fila.creadoEn)! };
  }
}

export class GrupoDeParticipanteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty() tipoProductoCodigo: string;
  @ApiProperty() tipoProductoNombre: string;
}

export class ParticipanteDetalleRespuesta extends ParticipanteRespuesta {
  @ApiProperty({ type: GrupoDeParticipanteRespuesta, nullable: true }) grupo: GrupoDeParticipanteRespuesta | null;
  @ApiProperty({ type: [PrendaEnGrupoRespuesta] }) prendas: PrendaEnGrupoRespuesta[];

  static desde(fila: ParticipanteDetalleFila): ParticipanteDetalleRespuesta {
    return {
      ...ParticipanteRespuesta.desde(fila),
      grupo: fila.grupo ? { id: fila.grupo.id, pedidoId: fila.grupo.pedidoId, nombre: fila.grupo.nombre, tipoProductoId: fila.grupo.tipoProductoId, tipoProductoCodigo: fila.grupo.tipoProducto.codigo, tipoProductoNombre: fila.grupo.tipoProducto.nombre } : null,
      prendas: fila.prendas.map((prenda) => PrendaEnGrupoRespuesta.desde(prenda)),
    };
  }
}

export class EliminacionParticipanteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;

  static desde(fila: EliminacionParticipanteRespuesta): EliminacionParticipanteRespuesta { return { id: fila.id, eliminado: fila.eliminado }; }
}
