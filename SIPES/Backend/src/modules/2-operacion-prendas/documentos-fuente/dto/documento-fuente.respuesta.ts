import { ApiProperty } from '@nestjs/swagger';
import { TipoDocumentoFuente } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type DocumentoFila = {
  id: string;
  pedidoId: string;
  tipo: TipoDocumentoFuente;
  nombreOriginal: string;
  guardadoEn: Date;
  mimeType?: string;
  nota?: string | null;
  guardadoPor?: { nombre: string };
};

export class DocumentoFuenteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty({ enum: TipoDocumentoFuente }) tipo: TipoDocumentoFuente;
  @ApiProperty() nombreOriginal: string;
  @ApiProperty({ nullable: true }) mimeType: string | null;
  @ApiProperty({ nullable: true }) nota: string | null;
  @ApiProperty({ nullable: true }) guardadoPorNombre: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) guardadoEn: string;

  static desde(fila: DocumentoFila): DocumentoFuenteRespuesta {
    return {
      id: fila.id,
      pedidoId: fila.pedidoId,
      tipo: fila.tipo,
      nombreOriginal: fila.nombreOriginal,
      mimeType: fila.mimeType ?? null,
      nota: fila.nota ?? null,
      guardadoPorNombre: fila.guardadoPor?.nombre ?? null,
      guardadoEn: aIso(fila.guardadoEn)!,
    };
  }
}

export class DescargaDocumentoFuenteRespuesta {
  @ApiProperty({ format: 'uri' }) url: string;
  @ApiProperty({ example: 300 }) expiraEnSegundos: number;

  static desde(fila: DescargaDocumentoFuenteRespuesta): DescargaDocumentoFuenteRespuesta {
    return { url: fila.url, expiraEnSegundos: fila.expiraEnSegundos };
  }
}
