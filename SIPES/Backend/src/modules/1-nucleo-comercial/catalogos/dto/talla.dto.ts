import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTallaDto {
  @ApiProperty({ description: 'ID del tipo de producto al que pertenece la talla' })
  @IsString()
  @IsNotEmpty()
  tipoProductoId: string;

  @ApiProperty({ example: 'M' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ example: 'Mediana' })
  @IsString()
  @IsNotEmpty()
  etiqueta: string;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  orden?: number;
}

export class UpdateTallaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  etiqueta?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  orden?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
