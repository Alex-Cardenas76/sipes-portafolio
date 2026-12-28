import { Genero, TipoPrenda } from '@prisma/client';
import { ArrayMinSize, IsArray, IsBoolean, IsEnum, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CargaMasivaFilaDto {
  @ApiPropertyOptional({ type: String, description: 'Nombre o código del producto permitido para esta fila' })
  @IsOptional()
  @IsString()
  producto?: string;

  @ApiProperty()
  @IsString()
  nombre: string;

  @ApiPropertyOptional({ type: String, description: 'Corte individual para grupos Por prenda' })
  @IsOptional()
  @IsString()
  corte?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  apodo?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  talla?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  tallaShort?: string;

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
  @IsBoolean()
  @IsOptional()
  esArquero?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(500)
  observaciones?: string;
}

export class CargaMasivaDto {
  @ApiProperty({ type: () => CargaMasivaFilaDto, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CargaMasivaFilaDto)
  filas: CargaMasivaFilaDto[];

}
