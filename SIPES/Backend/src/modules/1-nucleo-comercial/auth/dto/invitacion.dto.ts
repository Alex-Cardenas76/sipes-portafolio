import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { RegisterDto } from './register.dto';

export class InvitarUsuarioDto extends OmitType(RegisterDto, ['password', 'activo'] as const) {}

export class TokenYPasswordDto {
  @ApiProperty({ minLength: 64, maxLength: 64 })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token: string;

  @ApiProperty({ minLength: 10, maxLength: 72 })
  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;
}

export class AceptarInvitacionDto extends TokenYPasswordDto {}

export class ReenviarInvitacionDto {
  @ApiPropertyOptional({ example: 'trabajador@example.com', description: 'Corrige el correo de la invitación pendiente antes de reenviarla' })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;
}
