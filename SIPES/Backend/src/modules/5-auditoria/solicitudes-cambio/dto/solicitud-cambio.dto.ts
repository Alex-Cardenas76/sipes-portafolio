import { EstadoSolicitudCambio } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CrearSolicitudCambioDto {
  @ApiProperty({ example: 'Cambiar el número del jugador 7 a 17' })
  @IsString()
  @IsNotEmpty()
  descripcion: string;

  @ApiProperty({ example: 'Directora del colegio', description: 'Quién pidió el cambio; texto libre' })
  @IsString()
  @IsNotEmpty()
  solicitanteNombre: string;

  @ApiPropertyOptional({ description: 'Prenda del pedido a la que se refiere' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  prendaId?: string;
}

export class ListarSolicitudesCambioDto {
  @ApiPropertyOptional({ enum: EstadoSolicitudCambio })
  @IsOptional()
  @IsEnum(EstadoSolicitudCambio)
  estado?: EstadoSolicitudCambio;
}
