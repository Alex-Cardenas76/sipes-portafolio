import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class GuardarPartePreparacionDto {
  @ApiPropertyOptional({ minimum: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) numero?: number;
  @ApiProperty({ enum: ['TELA', 'RIB', 'BANDEROLA'] }) @IsString() @IsNotEmpty() tipo: 'TELA' | 'RIB' | 'BANDEROLA';
  @ApiPropertyOptional() @IsOptional() @IsString() telaValorId?: string;
  @ApiPropertyOptional({ minimum: 1, description: 'Obligatorio en TELA y RIB; la banderola mide siempre 180 cm de ancho' }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) anchoCm?: number;
  @ApiPropertyOptional({ minimum: 1, description: 'Obligatorio en TELA y RIB; la banderola mide siempre 100 cm de alto' }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) largoCm?: number;
  @ApiPropertyOptional({ minimum: 1, description: 'Obligatorio en BANDEROLA: número de la banderola acordada a la que corresponde la parte' }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) banderolaNumero?: number;
  @ApiPropertyOptional({ type: 'string', format: 'binary', description: 'Vista previa PNG, JPG o WEBP de hasta 3 MB' })
  @IsOptional()
  preview?: unknown;
}

export class ObservarPreparacionDto {
  @ApiProperty({ example: 'El ancho de las mangas no coincide con el molde' })
  @IsString()
  @IsNotEmpty()
  comentario: string;
}

export class AprobarPreparacionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  comentario?: string;
}

export class EnviarRevisionPreparacionDto {
  @ApiPropertyOptional({ description: 'Verdadero cuando el diseñador revisó todas las partes heredadas de la preparación anterior; es obligatorio si quedan partes sin verificar' })
  @IsOptional()
  @IsBoolean()
  confirmaRevisionPartes?: boolean;
}

export class GuardarEnlacesPreparacionDto {
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uri' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  enlaceCorel?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'uri' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  enlaceZipTiff?: string | null;
}
