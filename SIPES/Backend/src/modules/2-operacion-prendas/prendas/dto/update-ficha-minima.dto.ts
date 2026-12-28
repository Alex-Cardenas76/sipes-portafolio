import { Genero, TipoPrenda } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateFichaMinimaDto {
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

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  nombreEnPrenda?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  disenoId?: string;

  @ApiPropertyOptional({ enum: TipoPrenda })
  @IsEnum(TipoPrenda)
  @IsOptional()
  tipoPrenda?: TipoPrenda;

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
