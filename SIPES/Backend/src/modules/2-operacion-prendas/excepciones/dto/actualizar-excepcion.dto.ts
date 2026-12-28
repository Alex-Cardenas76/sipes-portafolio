import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ActualizarExcepcionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  valorAtributoId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  motivo?: string;
}
