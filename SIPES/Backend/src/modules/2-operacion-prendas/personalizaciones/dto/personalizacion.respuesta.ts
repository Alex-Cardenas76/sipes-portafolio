import { ApiProperty } from '@nestjs/swagger';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type PersonalizacionFila = {
  id: string;
  prendaId: string;
  ubicacionId: string;
  contenido: string;
  creadoEn: Date;
  ubicacion: { codigo: string; nombre: string };
};

export class PersonalizacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() prendaId: string;
  @ApiProperty() ubicacionId: string;
  @ApiProperty() ubicacionCodigo: string;
  @ApiProperty() ubicacionNombre: string;
  @ApiProperty() contenido: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;

  static desde(fila: PersonalizacionFila): PersonalizacionRespuesta {
    return {
      id: fila.id,
      prendaId: fila.prendaId,
      ubicacionId: fila.ubicacionId,
      ubicacionCodigo: fila.ubicacion.codigo,
      ubicacionNombre: fila.ubicacion.nombre,
      contenido: fila.contenido,
      creadoEn: aIso(fila.creadoEn)!,
    };
  }
}

export class AplicacionPersonalizacionGrupoRespuesta {
  @ApiProperty() grupoId: string;
  @ApiProperty() ubicacionId: string;
  @ApiProperty({ description: 'Prendas que no tenían la ubicación y la recibieron' }) creadas: number;
  @ApiProperty({ description: 'Prendas cuyo contenido se reemplazó; solo con reemplazar' }) actualizadas: number;
  @ApiProperty({ description: 'Prendas que se dejaron como estaban' }) omitidas: number;

  static desde(fila: AplicacionPersonalizacionGrupoRespuesta): AplicacionPersonalizacionGrupoRespuesta {
    return { grupoId: fila.grupoId, ubicacionId: fila.ubicacionId, creadas: fila.creadas, actualizadas: fila.actualizadas, omitidas: fila.omitidas };
  }
}

export class EliminacionPersonalizacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;

  static desde(fila: EliminacionPersonalizacionRespuesta): EliminacionPersonalizacionRespuesta {
    return { id: fila.id, eliminado: fila.eliminado };
  }
}
