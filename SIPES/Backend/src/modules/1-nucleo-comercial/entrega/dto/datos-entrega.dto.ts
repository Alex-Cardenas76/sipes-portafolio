import { ModalidadEntrega } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class GuardarDatosEntregaDto {
  @ApiPropertyOptional({ description: 'Confirma que la corrección fue coordinada con Despacho y la agencia' })
  @IsOptional() @IsBoolean() correccionCoordinada?: boolean;

  @ApiProperty({ enum: ModalidadEntrega })
  @IsEnum(ModalidadEntrega)
  modalidad: ModalidadEntrega;

  @ApiPropertyOptional({ description: 'Nombre del destinatario o de la persona autorizada para recojo' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  nombreCompleto?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  dni?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  celular?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  departamento?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  provincia?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  agenciaDestino?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  ciudad?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  distrito?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  agencia?: string;

  @ApiPropertyOptional({ description: 'Dirección completa de envío; solo en envíos' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  direccion?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  referencia?: string;

  @ApiPropertyOptional({ description: 'Código opcional proporcionado para un envío; los registros antiguos de recojo se conservan' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigoRecojo?: string;

  @ApiPropertyOptional({ description: 'Motivo obligatorio al modificar datos después del cierre comercial' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  motivoCambio?: string;

  @ApiPropertyOptional({ description: 'Correo opcional para cualquier modalidad' })
  @IsOptional()
  @IsEmail()
  correo?: string;
}

export class RegistrarGuiaDto {
  @ApiProperty({ example: '5521-889034', description: 'Número de guía de la agencia de transporte' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  numeroGuia: string;
}

export class RegistrarEntregaAgenciaDto {
  @ApiPropertyOptional({ description: 'Confirma que el paquete fue entregado a la agencia' })
  @IsOptional() @IsBoolean() confirmadoAgencia?: boolean;

  @ApiPropertyOptional({ description: 'Número de guía proporcionado por la agencia' })
  @IsOptional() @IsString() @MaxLength(80) numeroGuia?: string;
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) costoEnvio?: number;
  @ApiPropertyOptional({ enum: ['DESTINATARIO', 'SUBLITEX', 'PAGADO'] })
  @IsOptional() @IsEnum(['DESTINATARIO', 'SUBLITEX', 'PAGADO']) pagoEnvio?: 'DESTINATARIO' | 'SUBLITEX' | 'PAGADO';
}
