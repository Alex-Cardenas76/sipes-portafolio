import { ApiProperty } from '@nestjs/swagger';
import { TipoRegalo } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';
import { NOMBRE_DE_REGALO } from '../../regalos/reglas-regalo';

interface EntregaRegaloFila {
  camisetasEntregadas: number;
  cintasEntregadas: number;
  banderolasEntregadas: number;
  observaciones: string | null;
  registradoEn: Date;
}

export class RegaloAcordadoEntregaRespuesta {
  @ApiProperty({ enum: TipoRegalo }) tipo: TipoRegalo;
  @ApiProperty({ example: 'Cinta de capitán' }) nombre: string;
  @ApiProperty() cantidad: number;
}

export class RegaloEntregadoRespuesta {
  @ApiProperty() camisetasEntregadas: number;
  @ApiProperty() cintasEntregadas: number;
  @ApiProperty() banderolasEntregadas: number;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) registradoEn: string;
}

export class EntregaRegaloRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ description: 'El pedido tiene regalos acordados' }) tieneRegalos: boolean;
  @ApiProperty({ description: 'Hay regalos acordados y aún no se registró su entrega: impide marcar el pedido como entregado' }) pendiente: boolean;
  @ApiProperty({ type: [RegaloAcordadoEntregaRespuesta], description: 'Solo los tipos y las cantidades acordados' }) acordados: RegaloAcordadoEntregaRespuesta[];
  @ApiProperty({ description: 'Prendas de tipo regalo que son camisetas y están registradas en la Lista' }) camisetasRegistradas: number;
  @ApiProperty({ type: RegaloEntregadoRespuesta, nullable: true }) entregado: RegaloEntregadoRespuesta | null;

  static desde(fila: {
    pedidoId: string;
    acordados: Array<{ tipo: TipoRegalo; cantidad: number }>;
    camisetasRegistradas: number;
    entregado: EntregaRegaloFila | null;
  }): EntregaRegaloRespuesta {
    const { entregado } = fila;
    const tieneRegalos = fila.acordados.length > 0;
    return {
      pedidoId: fila.pedidoId,
      tieneRegalos,
      pendiente: tieneRegalos && !entregado,
      acordados: fila.acordados.map((acuerdo) => ({ tipo: acuerdo.tipo, nombre: NOMBRE_DE_REGALO[acuerdo.tipo], cantidad: acuerdo.cantidad })),
      camisetasRegistradas: fila.camisetasRegistradas,
      entregado: entregado
        ? {
            camisetasEntregadas: entregado.camisetasEntregadas,
            cintasEntregadas: entregado.cintasEntregadas,
            banderolasEntregadas: entregado.banderolasEntregadas,
            observaciones: entregado.observaciones,
            registradoEn: aIso(entregado.registradoEn)!,
          }
        : null,
    };
  }
}
