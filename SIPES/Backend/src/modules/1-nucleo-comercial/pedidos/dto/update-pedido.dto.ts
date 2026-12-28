import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdatePedidoDto {
  @ApiPropertyOptional({ description: 'Contacto del mismo cliente del pedido' })
  @IsOptional()
  @IsString()
  contactoClienteId?: string;

  @ApiPropertyOptional({ description: 'Recepcionista responsable' })
  @IsOptional()
  @IsString()
  responsableInternoId?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Posterior a la fecha del pedido (R-A10)' })
  @IsOptional()
  @IsDateString()
  fechaCompromiso?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  observaciones?: string;

  @ApiPropertyOptional({ example: 'P-2026-001', description: 'Código del control anterior; único' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigoLegado?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  nombreProyecto?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  deporte?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  vendedorExterno?: string;

  @ApiPropertyOptional({ nullable: true, description: 'Usuario DISENO activo; null lo retira' })
  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @IsString()
  @IsNotEmpty()
  disenadorId?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Usuario DISENO activo distinto del principal; null lo retira' })
  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @IsString()
  @IsNotEmpty()
  coDisenadorId?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Tela principal del pedido (valor del atributo TELA); null la retira. No se cambia con la Lista cerrada' })
  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @IsString()
  @IsNotEmpty()
  telaValorId?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 4000, description: 'Indicaciones del cliente; se pueden cambiar hasta que la confirmación esté firmada' })
  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @IsString()
  @MaxLength(4000)
  indicacionesCliente?: string | null;
}
