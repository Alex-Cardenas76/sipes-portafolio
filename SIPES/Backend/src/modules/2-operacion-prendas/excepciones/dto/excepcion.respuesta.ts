import { ApiProperty } from '@nestjs/swagger';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type ExcepcionFila = {
  id: string; prendaId: string; atributoId: string; valorAtributoId: string; motivo: string | null; creadoEn: Date;
  atributo: { codigo: string; nombre: string };
  valor: { codigo: string; etiqueta: string };
  prenda?: { id: string; grupoId: string; participanteId: string };
};

export class PrendaDeExcepcionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() grupoId: string;
  @ApiProperty() participanteId: string;
}

export class ExcepcionPrendaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() prendaId: string;
  @ApiProperty() atributoId: string;
  @ApiProperty() atributoCodigo: string;
  @ApiProperty() atributoNombre: string;
  @ApiProperty() valorAtributoId: string;
  @ApiProperty() valorCodigo: string;
  @ApiProperty() valorEtiqueta: string;
  @ApiProperty({ nullable: true }) motivo: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: PrendaDeExcepcionRespuesta, nullable: true }) prenda: PrendaDeExcepcionRespuesta | null;

  static desde(fila: ExcepcionFila): ExcepcionPrendaRespuesta {
    return {
      id: fila.id, prendaId: fila.prendaId, atributoId: fila.atributoId,
      atributoCodigo: fila.atributo.codigo, atributoNombre: fila.atributo.nombre,
      valorAtributoId: fila.valorAtributoId, valorCodigo: fila.valor.codigo, valorEtiqueta: fila.valor.etiqueta,
      motivo: fila.motivo, creadoEn: aIso(fila.creadoEn)!,
      prenda: fila.prenda ? { id: fila.prenda.id, grupoId: fila.prenda.grupoId, participanteId: fila.prenda.participanteId } : null,
    };
  }
}

export class EliminacionExcepcionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;
  static desde(fila: EliminacionExcepcionRespuesta): EliminacionExcepcionRespuesta { return { ...fila }; }
}
