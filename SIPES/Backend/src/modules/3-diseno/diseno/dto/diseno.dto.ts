import { RolColorDiseno, TipoJugador } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';

export class CrearDisenoDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsEnum(TipoJugador) tipoJugador: TipoJugador;
  @IsArray() @ArrayMinSize(1) @IsString({ each: true }) tipoProductoIds: string[];
}

export class ProductosCompatiblesDto {
  @IsArray() @IsString({ each: true }) tipoProductoIds: string[];
}

export class ActualizarDisenoDto {
  @IsString() @IsNotEmpty() @IsOptional() nombre?: string;
  @IsBoolean() @IsOptional() activo?: boolean;
}

export class ValorConfiguracionDto {
  @IsString() @IsNotEmpty() atributoId: string;
  @IsString() @IsNotEmpty() valorAtributoId: string;
}

export class GuardarConfiguracionDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => ValorConfiguracionDto)
  valores: ValorConfiguracionDto[];
}

export class RechazarVersionDto {
  @IsString() @IsOptional() motivo?: string;
}

export class CrearColorPedidoDto {
  @IsString() @IsNotEmpty() nombre: string;
  @IsString() @IsOptional() codigoHex?: string;
  @IsString() @IsOptional() referenciaFisica?: string;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykC?: number;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykM?: number;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykY?: number;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykK?: number;
}

export class VincularColorVersionDto {
  @IsString() @IsNotEmpty() colorPedidoId: string;
  @IsEnum(RolColorDiseno) rol: RolColorDiseno;
  @IsString() @IsOptional() rolDetalle?: string;
  @IsInt() @Min(0) @IsOptional() orden?: number;
}

export class ActualizarColorVersionDto {
  @IsString() @IsOptional() nombreCongelado?: string;
  @IsString() @IsOptional() codigoHexCongelado?: string;
  @IsString() @IsOptional() referenciaFisicaCongelada?: string;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykCCongelado?: number;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykMCongelado?: number;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykYCongelado?: number;
  @IsInt() @Min(0) @Max(100) @IsOptional() cmykKCongelado?: number;
}
