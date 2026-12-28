import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TipoItemCosto } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ADELANTO_MAXIMO_PORCENTAJE, ADELANTO_MINIMO_PORCENTAJE } from '../../../../../core/utils/reglas-comerciales';

/** Conceptos que Recepción puede agregar a mano; los productos y recargos los calcula el sistema. */
export const TIPOS_AJUSTE = [TipoItemCosto.ADICIONAL, TipoItemCosto.DESCUENTO, TipoItemCosto.ENVIO, TipoItemCosto.OTRO] as const;

const MENSAJE_ADELANTO_MINIMO = `El adelanto no puede ser menor que el ${ADELANTO_MINIMO_PORCENTAJE} %.`;

export class CalcularCostosDto {
  @ApiPropertyOptional({ minimum: ADELANTO_MINIMO_PORCENTAJE, maximum: ADELANTO_MAXIMO_PORCENTAJE, default: ADELANTO_MINIMO_PORCENTAJE })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(ADELANTO_MINIMO_PORCENTAJE, { message: MENSAJE_ADELANTO_MINIMO })
  @Max(ADELANTO_MAXIMO_PORCENTAJE)
  porcentajeAdelanto?: number;
}

export class DefinirAdelantoCostosDto {
  @ApiProperty({ minimum: ADELANTO_MINIMO_PORCENTAJE, maximum: ADELANTO_MAXIMO_PORCENTAJE, example: 60 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(ADELANTO_MINIMO_PORCENTAJE, { message: MENSAJE_ADELANTO_MINIMO })
  @Max(ADELANTO_MAXIMO_PORCENTAJE)
  porcentajeAdelanto: number;
}

export class AgregarAjusteCostosDto {
  @ApiProperty({ enum: TIPOS_AJUSTE, description: 'ADICIONAL, DESCUENTO autorizado, ENVIO u OTRO' })
  @IsEnum(TIPOS_AJUSTE)
  tipo: (typeof TIPOS_AJUSTE)[number];

  @ApiProperty({ example: 'Descuento autorizado por la gerencia' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  descripcion: string;

  @ApiProperty({ minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  cantidad: number;

  @ApiProperty({ minimum: 0, example: 50, description: 'Importe positivo; si el tipo es DESCUENTO, el sistema lo resta' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioUnitario: number;

  @ApiProperty({ example: 'Acordado con el cliente por WhatsApp' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  motivo: string;
}

export class EditarItemCostosDto {
  @ApiPropertyOptional({ description: 'Solo en conceptos agregados a mano' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  descripcion?: string;

  @ApiPropertyOptional({ minimum: 1, description: 'Solo en conceptos agregados a mano; la cantidad calculada se corrige en su origen' })
  @IsOptional()
  @IsInt()
  @Min(1)
  cantidad?: number;

  @ApiPropertyOptional({ minimum: 0, example: 45, description: 'Precio acordado; si difiere del calculado exige motivo' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precioUnitario?: number;

  @ApiPropertyOptional({ example: 'Precio acordado por volumen' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  motivo?: string;
}

export class MotivoCostosDto {
  @ApiProperty({ example: 'El cliente ya no lo necesita' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  motivo: string;
}

export class ConfirmarCostosDto {
  @ApiPropertyOptional({ description: 'Verdadero cuando Recepción revisó las advertencias del cálculo; obligatorio si las hay' })
  @IsOptional()
  @IsBoolean()
  advertenciasRevisadas?: boolean;
}
