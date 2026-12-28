import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';

export class CreateUbicacionDto {
  @ApiProperty({ example: 'PECHO_IZQUIERDO' })
  @IsString()
  @IsNotEmpty()
  codigo: string;

  @ApiProperty({ example: 'Pecho izquierdo' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  orden?: number;
}

export class UpdateUbicacionDto extends PartialType(OmitType(CreateUbicacionDto, ['codigo'] as const)) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
