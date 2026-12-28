import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';

export class SolicitarCambioCorreoDto {
  @ApiProperty({ example: 'trabajador@example.com' })
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class VerificarCorreoDto {
  @ApiProperty({ minLength: 64, maxLength: 64 })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token: string;
}
