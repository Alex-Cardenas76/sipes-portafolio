import { MedioPago } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, MinLength, Min } from 'class-validator';

export class RegistrarPagoDto {
  @ApiProperty({ minimum: 0.01, example: 500 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  monto: number;

  @ApiProperty({ enum: MedioPago })
  @IsEnum(MedioPago)
  medio: MedioPago;

  @ApiPropertyOptional({ example: 'OP-889977' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  numeroOperacion?: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', description: 'Por defecto, el momento del registro' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  fechaPago?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  notas?: string;
}

export class AnularPagoDto {
  @ApiProperty({ description: 'Motivo escrito de la anulación', example: 'Monto digitado por error' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  motivo: string;
}
