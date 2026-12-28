import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export class ConfirmarEntregaDto {
  @ApiPropertyOptional({ description: 'DNI verificado físicamente, obligatorio para recojo en local' })
  @IsOptional()
  @Matches(/^[0-9]{8}$/)
  dniVerificado?: string;
}
