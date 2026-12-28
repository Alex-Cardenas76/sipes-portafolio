import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AplicarPersonalizacionGrupoDto {
  @IsString()
  @IsNotEmpty({ message: 'La ubicación es obligatoria (R-F03).' })
  ubicacionId: string;

  @IsString()
  @IsNotEmpty({ message: 'El contenido del estampado es obligatorio.' })
  contenido: string;

  @IsString()
  @IsOptional()
  @IsNotEmpty()
  disenoId?: string;

  @IsBoolean()
  @IsOptional()
  reemplazar?: boolean;
}
