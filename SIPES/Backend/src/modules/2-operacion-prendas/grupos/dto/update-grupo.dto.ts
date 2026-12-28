import { PoliticaNumeracion } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateIf } from 'class-validator';

export class UpdateGrupoDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  nombre?: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Corte común del catálogo o null para elegir por prenda' })
  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @IsString()
  @IsNotEmpty()
  corteValorId?: string | null;

  @ApiPropertyOptional({ minimum: 1, description: 'Cantidad contratada del grupo; el mínimo se exige por tela al cerrar la Lista' })
  @IsOptional()
  @IsInt()
  @Min(1)
  cantidadContratada?: number;

  @ApiPropertyOptional({ enum: PoliticaNumeracion })
  @IsOptional()
  @IsEnum(PoliticaNumeracion)
  politicaNumeracion?: PoliticaNumeracion;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  observaciones?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  justificacionDiferenciaCantidad?: string | null;
}
