import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CrearNestingDto {
  @ApiProperty({ example: 'NST-2026-0001' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ description: 'Valor del atributo TELA con el que se imprime este nesting' })
  @IsString()
  @IsNotEmpty()
  telaId: string;

  @ApiPropertyOptional({ minimum: 1, default: 180 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  anchoImpresionCm?: number;

  @ApiProperty({ minimum: 1, example: 1500 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  largoTotalCm: number;
}

export class ActualizarNestingDto {
  @ApiProperty({ minimum: 1, example: 1600 })
  @IsInt()
  @Min(1)
  largoTotalCm: number;
}

export class CrearParteNestingDto {
  @ApiProperty({ description: 'Pedido al que pertenece la parte; un nesting puede mezclar pedidos' })
  @IsString()
  @IsNotEmpty()
  pedidoId: string;

  @ApiProperty({ description: 'Detalle de la preparación aprobada de ese pedido' })
  @IsOptional()
  @IsString()
  preparacionProduccionDetalleId?: string;

  @ApiPropertyOptional({ description: 'Parte TIF de una preparación aprobada; usa sus medidas sin repetirlas' })
  @IsOptional()
  @IsString()
  preparacionParteId?: string;

  @ApiPropertyOptional({ minimum: 1, description: 'Si se omite, se asigna el siguiente número del nesting' })
  @IsOptional()
  @IsInt()
  @Min(1)
  numeroParte?: number;

  @ApiProperty({ minimum: 1, example: 60 })
  @IsOptional()
  @IsInt()
  @Min(1)
  anchoCm?: number;

  @ApiProperty({ minimum: 1, example: 75 })
  @IsOptional()
  @IsInt()
  @Min(1)
  largoCm?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  esRib?: boolean;
}
