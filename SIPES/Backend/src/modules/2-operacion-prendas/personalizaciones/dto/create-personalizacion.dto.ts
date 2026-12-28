import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePersonalizacionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  prendaId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'La ubicación es obligatoria (R-F03).' })
  ubicacionId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'El contenido del estampado es obligatorio.' })
  contenido: string;
}
