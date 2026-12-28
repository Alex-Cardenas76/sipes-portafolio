import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CrearDocumentoDto {
  @ApiPropertyOptional({ description: 'Documento del mismo pedido y tipo al que reemplaza al emitirse' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  reemplazaAId?: string;
}

export class EmitirProformaDto {
  @ApiPropertyOptional({ minimum: 1, example: 6, description: 'Número de cotización que lleva el PDF adjunto (el de numeroCotizacionPropuesto). Si ya lo tomó otra proforma, la emisión responde 409 con el número esperado' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  numeroCotizacion?: number;
}

export class MotivoProformaDto {
  @ApiPropertyOptional({ example: 'El cliente pidió otra cantidad' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  motivo?: string;
}
