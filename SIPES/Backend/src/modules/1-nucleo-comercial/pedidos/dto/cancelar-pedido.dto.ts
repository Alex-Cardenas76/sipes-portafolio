import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CancelarPedidoDto {
  @ApiProperty({ example: 'El cliente desistió del pedido' })
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  motivo: string;
}
