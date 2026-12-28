import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';
import { TokenYPasswordDto } from './invitacion.dto';

export class SolicitarRecuperacionDto {
  @ApiProperty({ example: 'usuario@sublitex.com' })
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class RestablecerPasswordDto extends TokenYPasswordDto {}
