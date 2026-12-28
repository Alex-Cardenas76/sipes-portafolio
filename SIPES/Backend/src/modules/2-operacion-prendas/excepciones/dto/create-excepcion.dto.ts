import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateExcepcionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  prendaId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  atributoId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  valorAtributoId: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  motivo?: string;
}
