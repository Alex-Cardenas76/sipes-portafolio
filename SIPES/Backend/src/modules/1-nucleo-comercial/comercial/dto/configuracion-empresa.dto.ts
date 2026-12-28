import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class GuardarConfiguracionEmpresaDto {
  @ApiProperty({ example: 'Razón social del titular de la cuenta' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  razonSocial: string;

  @ApiProperty({ example: '000-0000000' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  numeroCuenta: string;

  @ApiProperty({ example: '000 000 00000000000 00' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  cci: string;

  @ApiProperty({ example: '+51 900 000 000' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  telefono: string;

  @ApiProperty({ example: '@sublitex.pe' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  instagram: string;

  @ApiProperty({ example: 'Diseño y confección de camisetas personalizadas' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  servicioPorDefecto: string;

  @ApiProperty({ example: '7 días hábiles' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  tiempoEntrega: string;

  @ApiProperty({ example: 'Una vez confirmado el anticipo' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  inicioProyecto: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 100, default: 18, description: 'Porcentaje de IGV que el documento menciona; no se suma al total' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  igvPorcentaje?: number;

  @ApiPropertyOptional({ default: false, description: 'Falso: el documento dice «NO INCLUYE». Verdadero: los precios ya incluyen el IGV. En ambos casos el total es el subtotal' })
  @IsOptional()
  @IsBoolean()
  igvIncluido?: boolean;
}
