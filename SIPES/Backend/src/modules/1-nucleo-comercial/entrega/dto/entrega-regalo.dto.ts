import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class RegistrarEntregaRegaloDto {
  @ApiProperty({ minimum: 0, example: 1, description: 'Camisetas de regalo que salieron con el pedido; no puede superar las acordadas ni las registradas en la Lista' })
  @IsInt()
  @Min(0)
  camisetasEntregadas: number;

  @ApiProperty({ minimum: 0, example: 1, description: 'Cintas de capitán que salieron con el pedido; no puede superar las acordadas' })
  @IsInt()
  @Min(0)
  cintasEntregadas: number;

  @ApiProperty({ minimum: 0, example: 1, description: 'Banderolas que salieron con el pedido; no puede superar las acordadas' })
  @IsInt()
  @Min(0)
  banderolasEntregadas: number;

  @ApiPropertyOptional({ description: 'Obligatoria cuando no salió nada del regalo', example: 'El cliente no recogió el regalo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  observaciones?: string;
}
