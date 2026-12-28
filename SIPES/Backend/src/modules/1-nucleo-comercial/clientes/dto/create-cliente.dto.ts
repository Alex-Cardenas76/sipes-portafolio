import { IsString, IsNotEmpty, IsOptional, IsEnum, IsEmail, ValidateIf, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TipoCliente, TipoDocumento } from '@prisma/client';
import { CreateClienteContactoDto } from './create-cliente-contacto.dto';

export class CreateClienteDto {
  @ApiProperty({ enum: TipoCliente, example: TipoCliente.COLEGIO })
  @IsEnum(TipoCliente)
  tipo: TipoCliente;

  @ApiProperty({ enum: TipoDocumento, example: TipoDocumento.RUC })
  @IsEnum(TipoDocumento)
  tipoDocumento: TipoDocumento;

  @ApiPropertyOptional({ type: String, nullable: true, example: '20123456789', description: 'Opcional para clientes particulares' })
  @IsOptional()
  @IsString()
  numeroDocumento?: string | null;

  @ApiProperty({ example: 'Colegio San Agustin S.A.C.' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre de facturación es obligatorio.' })
  nombreFacturacion: string;

  @ApiPropertyOptional({ example: 'Colegio San Agustin' })
  @IsOptional()
  @IsString()
  nombreComercial?: string;

  @ApiPropertyOptional({ example: 'Av. Los Olivos 123' })
  @IsOptional()
  @IsString()
  direccion?: string;

  @ApiPropertyOptional({ example: 'San Isidro' })
  @IsOptional()
  @IsString()
  distrito?: string;

  @ApiPropertyOptional({ example: 'Lima' })
  @IsOptional()
  @IsString()
  provincia?: string;

  @ApiPropertyOptional({ example: 'Lima' })
  @IsOptional()
  @IsString()
  departamento?: string;

  @ApiPropertyOptional({ example: 'Cliente recurrente desde 2024' })
  @IsOptional()
  @IsString()
  observaciones?: string;

  @ApiPropertyOptional({
    description: 'Solo PARTICULAR sin contactos: teléfono del contacto principal que se genera',
    example: '999888777',
  })
  @IsOptional()
  @IsString()
  telefono?: string;

  @ApiPropertyOptional({
    description: 'Solo PARTICULAR sin contactos: correo del contacto principal que se genera',
    example: 'cliente@correo.com',
  })
  @IsOptional()
  @ValidateIf((dto) => Boolean(dto.email))
  @IsEmail({}, { message: 'El correo no es válido.' })
  email?: string;

  @ApiPropertyOptional({ type: [CreateClienteContactoDto], description: 'Obligatorio salvo para PARTICULAR' })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateClienteContactoDto)
  contactos?: CreateClienteContactoDto[];
}
