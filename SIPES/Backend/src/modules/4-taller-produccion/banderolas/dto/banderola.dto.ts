import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { EstadoBanderola } from '../banderola-regalo';

export class GuardarBanderolaDto {
  @ApiPropertyOptional({ maxLength: 500, example: 'Escudo del colegio y la frase «Siempre juntos»', description: 'Elementos o contenido que llevará esta banderola' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  contenido?: string;

  @ApiPropertyOptional({ type: 'string', format: 'binary', description: 'Imagen de referencia del cliente (PNG, JPG o WEBP de hasta 3 MB). Es obligatoria para preparar la banderola, pero puede cargarse después de aceptar la confirmación' })
  @IsOptional()
  referencia?: unknown;
}

export class BanderolaRespuesta {
  @ApiProperty({ minimum: 1 }) numero: number;
  @ApiProperty({ nullable: true }) contenido: string | null;
  @ApiProperty({ description: 'Verdadero si Recepción ya subió la imagen de referencia; se descarga con GET /api/pedidos/:pedidoId/banderolas/:numero/referencia' }) tieneReferencia: boolean;
  @ApiProperty({ nullable: true, description: 'Parte de la preparación vigente que corresponde a esta banderola' }) parteId: string | null;
  @ApiProperty() parteTienePreview: boolean;
  @ApiProperty({ enum: ['EN_ESPERA_DE_REFERENCIA', 'REFERENCIA_LISTA', 'PARTE_REGISTRADA'], description: 'EN_ESPERA_DE_REFERENCIA: Diseño aún no puede prepararla' }) estado: EstadoBanderola;
}

export class BanderolasPedidoRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ description: 'Banderolas acordadas como regalo; vacío si el pedido no incluye ninguna' }) cantidad: number;
  @ApiProperty({ example: 180 }) anchoCm: number;
  @ApiProperty({ example: 100 }) altoCm: number;
  @ApiProperty({ type: [BanderolaRespuesta] }) banderolas: BanderolaRespuesta[];
}
