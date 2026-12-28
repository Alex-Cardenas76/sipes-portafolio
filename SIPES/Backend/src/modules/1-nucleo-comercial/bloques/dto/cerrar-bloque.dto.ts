import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CerrarBloqueDto {
  @ApiPropertyOptional({ example: 'Cierre acordado con el cliente' })
  @IsOptional()
  @IsString()
  motivo?: string;
}
