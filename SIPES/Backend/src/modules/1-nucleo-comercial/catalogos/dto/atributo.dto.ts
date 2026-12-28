import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';

export class CreateAtributoDto {
  @ApiProperty({ example: 'TELA' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ example: 'Tela' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  obligatorio?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  criticoProduccion?: boolean;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  orden?: number;
}

export class UpdateAtributoDto extends PartialType(OmitType(CreateAtributoDto, ['codigo'] as const)) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CreateValorAtributoDto {
  @ApiProperty({ example: 'DRY_FIT' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ example: 'Dry Fit' })
  @IsString()
  @IsNotEmpty()
  etiqueta: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  orden?: number;
}

export class UpdateValorAtributoDto extends PartialType(OmitType(CreateValorAtributoDto, ['codigo'] as const)) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
