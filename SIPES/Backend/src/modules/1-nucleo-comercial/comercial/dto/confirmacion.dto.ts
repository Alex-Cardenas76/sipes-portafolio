import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CanalAceptacion } from '@prisma/client';
import { IsEnum, IsIn, IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export const METODO_FIRMA_BOTON = 'BOTON';

/** Aceptación del cliente: nombre y DNI, la fecha en que ocurrió y el canal. La captura es opcional. */
export class FirmarConfirmacionDto {
  @ApiPropertyOptional({ enum: [METODO_FIRMA_BOTON], description: 'BOTON cuando no se adjunta captura; con captura se ignora' })
  @IsOptional()
  @IsIn([METODO_FIRMA_BOTON])
  metodo?: typeof METODO_FIRMA_BOTON;

  @ApiProperty({ maxLength: 200, example: 'Juan Pérez', description: 'Nombre del cliente que aceptó' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre: string;

  @ApiProperty({ example: '12345678', description: 'DNI del cliente que aceptó, 8 dígitos' })
  @IsString()
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener 8 dígitos.' })
  dni: string;

  @ApiProperty({ enum: CanalAceptacion, example: CanalAceptacion.WHATSAPP, description: 'Medio por el que el cliente aceptó' })
  @IsEnum(CanalAceptacion)
  canalAceptacion: CanalAceptacion;

  @ApiProperty({ example: '2026-11-10', description: 'Fecha en que el cliente aceptó (AAAA-MM-DD o fecha y hora ISO). No puede ser futura ni anterior a la emisión; es distinta de la fecha de registro' })
  @IsISO8601()
  fechaAceptacion: string;

  @ApiPropertyOptional({ maxLength: 40, description: 'Teléfono del cliente que aceptó; opcional' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  telefono?: string;
}
