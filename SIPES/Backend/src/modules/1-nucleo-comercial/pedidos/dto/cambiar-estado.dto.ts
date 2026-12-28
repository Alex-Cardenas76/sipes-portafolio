import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { EstadoPedido } from '@prisma/client';

export class CambiarEstadoDto {
  @ApiProperty({ enum: EstadoPedido, example: EstadoPedido.EN_CONFIGURACION })
  @IsEnum(EstadoPedido)
  estado: EstadoPedido;
}
