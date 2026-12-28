import { IsBoolean, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TipoDocumento } from '@prisma/client';

export class CreateClienteContactoDto {
  @ApiProperty({ example: 'David Pérez' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre completo del contacto es obligatorio.' })
  nombreCompleto: string;

  @ApiPropertyOptional({ example: 'Delegado' })
  @IsOptional()
  @IsString()
  cargo?: string;

  @ApiPropertyOptional({ example: 'david.perez@correo.com' })
  @IsOptional()
  @ValidateIf((dto) => Boolean(dto.email))
  @IsEmail({}, { message: 'El correo del contacto no es válido.' })
  email?: string;

  @ApiPropertyOptional({ example: '999888777' })
  @IsOptional()
  @IsString()
  telefono?: string;

  @ApiPropertyOptional({ enum: TipoDocumento, example: TipoDocumento.DNI })
  @IsOptional()
  @IsEnum(TipoDocumento)
  tipoDocumento?: TipoDocumento;

  @ApiPropertyOptional({ example: '12345678' })
  @IsOptional()
  @IsString()
  numeroDocumento?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  esPrincipal?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  esRepresentanteLegal?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  recibeComprobante?: boolean;
}
