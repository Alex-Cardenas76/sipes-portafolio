import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TipoRegalo } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class RegaloAcordadoDto {
  @ApiProperty({ enum: TipoRegalo, description: 'Cada regalo es una elección individual: camiseta, cinta de capitán o banderola de 180 x 100 cm' })
  @IsEnum(TipoRegalo)
  tipo: TipoRegalo;

  @ApiProperty({ minimum: 1, maximum: 100, example: 1, description: 'Cantidad total de ese tipo; el mismo tipo se puede repetir' })
  @IsInt()
  @Min(1)
  @Max(100)
  cantidad: number;

  @ApiPropertyOptional({ maxLength: 300, example: 'Acordado por WhatsApp el 10/11' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  observaciones?: string;
}

export class DefinirRegalosDto {
  @ApiProperty({
    type: [RegaloAcordadoDto],
    description: 'Todos los regalos acordados del pedido; reemplaza lo anterior. Una lista vacía quita todos. Cada tipo aparece una sola vez',
  })
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => RegaloAcordadoDto)
  regalos: RegaloAcordadoDto[];
}
