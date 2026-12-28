import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateParticipanteDto {
  @ApiProperty({ example: 'Juan Carlos Pérez' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la persona no puede estar vacío.' })
  nombrePersona: string;
}
