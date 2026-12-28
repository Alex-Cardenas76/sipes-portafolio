import { ApiProperty } from '@nestjs/swagger';
import { TipoRegalo } from '@prisma/client';
import { ANCHO_BANDEROLA_REGALO_CM, LARGO_BANDEROLA_REGALO_CM } from '../../../../core/utils/reglas-comerciales';
import { advertenciasDeRegalo, incumplimientosDeRegalo, NOMBRE_DE_REGALO } from '../reglas-regalo';
import { ResumenRegaloPedido } from '../resumen-regalo';

export class RegaloAcordadoRespuesta {
  @ApiProperty({ enum: TipoRegalo }) tipo: TipoRegalo;
  @ApiProperty({ example: 'Camiseta' }) nombre: string;
  @ApiProperty() cantidad: number;
  @ApiProperty({ nullable: true }) observaciones: string | null;
}

export class RegalosPedidoRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ description: 'Prendas de venta registradas: cada una cuenta como un producto, sin contar los regalos' }) productosDeVenta: number;
  @ApiProperty({ description: 'Regalos que se pueden acordar como máximo: uno por cada 12 productos de venta' }) maximo: number;
  @ApiProperty({ description: 'Regalos que todavía se pueden acordar' }) disponibles: number;
  @ApiProperty() totalAcordado: number;
  @ApiProperty({ type: [RegaloAcordadoRespuesta] }) acordados: RegaloAcordadoRespuesta[];
  @ApiProperty({ description: 'Prendas de tipo regalo que son camisetas y ya están registradas en la Lista' }) camisetasRegistradas: number;
  @ApiProperty({ example: 180, description: 'Largo fijo de la banderola de regalo en cm; una de otro tamaño se cobra como producto o adicional' }) banderolaLargoCm: number;
  @ApiProperty({ example: 100, description: 'Ancho fijo de la banderola de regalo en cm' }) banderolaAnchoCm: number;
  @ApiProperty({ type: [String], description: 'Avisos que no impiden cerrar la Lista, por ejemplo una camiseta de regalo acordada sin su prenda' }) advertencias: string[];
  @ApiProperty({ type: [String], description: 'Lo que impide cerrar la Lista: regalos sobre el máximo o más camisetas registradas que acordadas' }) incumplimientos: string[];

  static desde(pedidoId: string, resumen: ResumenRegaloPedido): RegalosPedidoRespuesta {
    const datos = { productosDeVenta: resumen.productosDeVenta, acordados: resumen.acordados, camisetasRegistradas: resumen.camisetasRegistradas };
    return {
      pedidoId,
      productosDeVenta: resumen.productosDeVenta,
      maximo: resumen.maximo,
      disponibles: Math.max(0, resumen.maximo - resumen.totalAcordado),
      totalAcordado: resumen.totalAcordado,
      acordados: resumen.acordados.map((acuerdo) => ({
        tipo: acuerdo.tipo,
        nombre: NOMBRE_DE_REGALO[acuerdo.tipo],
        cantidad: acuerdo.cantidad,
        observaciones: acuerdo.observaciones,
      })),
      camisetasRegistradas: resumen.camisetasRegistradas,
      banderolaLargoCm: LARGO_BANDEROLA_REGALO_CM,
      banderolaAnchoCm: ANCHO_BANDEROLA_REGALO_CM,
      advertencias: advertenciasDeRegalo(datos),
      incumplimientos: incumplimientosDeRegalo(datos),
    };
  }
}
