import { IsString, IsNotEmpty, IsEmail, IsEnum, IsOptional, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RolUsuario } from '@prisma/client';

export class RegisterDto {
  @ApiProperty({ example: 'usuario@sublitex.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'una-clave-larga-2026', minLength: 10, maxLength: 72 })
  @IsString()
  @MinLength(10, { message: 'La contraseña debe tener al menos 10 caracteres.' })
  @MaxLength(72, { message: 'La contraseña no puede superar los 72 caracteres.' })
  password: string;

  @ApiProperty({ example: 'Juan Perez' })
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ enum: RolUsuario, example: RolUsuario.RECEPCIONISTA })
  @IsEnum(RolUsuario)
  rol: RolUsuario;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  activo?: boolean;
}
