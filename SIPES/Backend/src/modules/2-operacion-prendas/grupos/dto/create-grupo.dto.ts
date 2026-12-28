import { PoliticaNumeracion } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMinSize, ArrayUnique, IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateIf } from 'class-validator';

export class CreateGrupoDto {
  @ApiProperty({ example: 'Camiseta principal' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ description: 'Producto fijo para todas las prendas del grupo' })
  @IsString()
  @IsNotEmpty()
  tipoProductoId: string;

  @ApiPropertyOptional({ type: [String], description: 'Productos habilitados en un grupo de varios productos' })
  @ValidateIf((_, valor) => valor !== undefined)
  @IsArray()
  @ArrayMinSize(2)
  @ArrayUnique()
  @IsString({ each: true })
  productosPermitidosIds?: string[];

  @ApiProperty({ type: String, nullable: true, description: 'Corte común del catálogo o null para elegir por prenda' })
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @IsNotEmpty()
  corteValorId: string | null;

  @ApiProperty({ minimum: 1, example: 20, description: 'Cantidad contratada del grupo; el mínimo se exige por tela al cerrar la Lista' })
  @IsInt()
  @Min(1)
  cantidadContratada: number;

  @ApiPropertyOptional({ enum: PoliticaNumeracion, default: PoliticaNumeracion.LIBRE })
  @IsOptional()
  @IsEnum(PoliticaNumeracion)
  politicaNumeracion?: PoliticaNumeracion;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  observaciones?: string;

  @ApiPropertyOptional({ description: 'Explica una diferencia aceptada entre cantidad contratada y real' })
  @IsOptional()
  @IsString()
  justificacionDiferenciaCantidad?: string;
}
