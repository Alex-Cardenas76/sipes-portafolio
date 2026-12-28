import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, ValidateIf } from 'class-validator';
import { UpdateFichaMinimaDto } from './update-ficha-minima.dto';

export class UpdatePrendaDto extends UpdateFichaMinimaDto {
  @ApiPropertyOptional({ type: String, description: 'Producto permitido del grupo. Solo cambia en grupos Varios productos.' })
  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsString()
  @IsNotEmpty()
  tipoProductoId?: string;
}
