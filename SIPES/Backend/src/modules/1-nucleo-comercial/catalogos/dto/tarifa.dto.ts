import { IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BaseTarifa, TipoTarifa } from '@prisma/client';

export class CreateTarifaDto {
  @ApiProperty({ enum: TipoTarifa, example: TipoTarifa.PRODUCTO })
  @IsEnum(TipoTarifa)
  tipo: TipoTarifa;

  @ApiProperty({ example: 'KIT_FUTBOL' })
  @IsString()
  @IsNotEmpty()
  concepto: string;

  @ApiProperty({ example: 150 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  valor: number;

  @ApiPropertyOptional({
    enum: BaseTarifa,
    default: BaseTarifa.PRENDA,
    description: 'Unidad sobre la que se multiplica al calcular la proforma automática: PRENDA (una vez por conjunto) o CAMISETA (una vez por camiseta del producto)',
  })
  @IsOptional()
  @IsEnum(BaseTarifa)
  base?: BaseTarifa;

  @ApiPropertyOptional({ example: '2026-11-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  vigenteDesde?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  nota?: string;
}

export class UpdateTarifaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  nota?: string;

  @ApiPropertyOptional({ example: '2026-12-31T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  vigenteHasta?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
