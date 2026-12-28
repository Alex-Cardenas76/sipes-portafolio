import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePedidoDto {
  @ApiProperty({ description: 'ID del cliente' })
  @IsString()
  @IsNotEmpty()
  clienteId: string;

  @ApiPropertyOptional({ description: 'Contacto del mismo cliente que coordina el pedido' })
  @IsOptional()
  @IsString()
  contactoClienteId?: string;

  @ApiPropertyOptional({
    description: 'Recepcionista responsable; si quien crea es RECEPCIONISTA, por defecto es esa persona',
  })
  @IsOptional()
  @IsString()
  responsableInternoId?: string;

  @ApiPropertyOptional({ example: '2026-12-15', description: 'Posterior a la fecha del pedido (R-A10)' })
  @IsOptional()
  @IsDateString()
  fechaCompromiso?: string;

  @ApiPropertyOptional({ example: 'Entrega prioritaria para el desfile' })
  @IsOptional()
  @IsString()
  observaciones?: string;

  @ApiPropertyOptional({ example: '2026-10-21', description: 'Fecha real de ingreso; solo ADMINISTRADOR. No puede ser futura' })
  @IsOptional()
  @IsDateString()
  fechaPedido?: string;

  @ApiPropertyOptional({ example: 'P-2026-001', description: 'Código del control anterior; único' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigoLegado?: string;

  @ApiPropertyOptional({ example: 'Promoción 94 - Insignia Perú' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  nombreProyecto?: string;

  @ApiPropertyOptional({ example: 'FÚTBOL' })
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

  @ApiPropertyOptional({ description: 'Usuario DISENO activo, diseñador principal' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  disenadorId?: string;

  @ApiPropertyOptional({ description: 'Usuario DISENO activo distinto del principal; exige disenadorId' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  coDisenadorId?: string;

  @ApiPropertyOptional({ description: 'Tela principal del pedido (valor del atributo TELA); las prendas la heredan salvo que su diseño o una excepción indiquen otra' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  telaValorId?: string;

  @ApiPropertyOptional({ maxLength: 4000, description: 'Indicaciones del cliente que se imprimen en la confirmación del pedido' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  indicacionesCliente?: string;
}
