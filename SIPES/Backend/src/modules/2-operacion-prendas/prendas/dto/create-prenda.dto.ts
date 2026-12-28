import { Genero, TipoPrenda } from '@prisma/client';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePrendaDto {
  @ApiPropertyOptional({ type: String, description: 'Producto elegido en un grupo de varios productos' })
  @IsOptional()
  @IsString()
  tipoProductoId?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  participanteId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  grupoId: string;

  @ApiPropertyOptional({ type: String, description: 'Corte individual para grupos Por prenda' })
  @IsOptional()
  @IsString()
  corteValorId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  tallaId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  tallaShortId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  numero?: string;

  @ApiPropertyOptional({ enum: Genero })
  @IsEnum(Genero)
  @IsOptional()
  genero?: Genero;

  @ApiPropertyOptional({ enum: TipoPrenda })
  @IsEnum(TipoPrenda)
  @IsOptional()
  tipoPrenda?: TipoPrenda;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  disenoId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  nombreEnPrenda?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  esArquero?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(500)
  observaciones?: string;
}
