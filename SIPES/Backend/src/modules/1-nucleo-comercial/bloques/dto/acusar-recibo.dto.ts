import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AreaAcuse } from '@prisma/client';

export class AcusarReciboDto {
  @ApiPropertyOptional({
    enum: AreaAcuse,
    description: 'Solo Diseño acusa estos cambios. DISENO la deduce de su rol; ADMINISTRADOR debe indicar DISENO',
  })
  @IsOptional()
  @IsEnum(AreaAcuse)
  area?: AreaAcuse;
}
