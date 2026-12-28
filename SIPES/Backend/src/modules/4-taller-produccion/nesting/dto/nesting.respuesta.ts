import { ApiProperty } from '@nestjs/swagger';
import { Nesting, NestingParte } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type ParteFila = Pick<NestingParte, 'id' | 'nestingId' | 'pedidoId' | 'preparacionProduccionDetalleId' | 'preparacionParteId' | 'numeroParte' | 'anchoCm' | 'largoCm' | 'esRib'> & { pedido: { id: string; codigo: string }; preparacionProduccionDetalle: { id: string; disenoId: string; diseno: { id: string; nombre: string } } | null; preparacionParte: { id: string; numero: number } | null };
type ConsumoFila = { pedidoId: string; pedidoCodigo: string; partes: number; areaCm2: number; largoProporcionalCm: number };
type NestingFila = Pick<Nesting, 'id' | 'codigo' | 'telaId' | 'anchoImpresionCm' | 'largoTotalCm' | 'imagenPreviewUrl' | 'creadoEn'> & { tela: { id: string; codigo: string; etiqueta: string }; partes: ParteFila[]; areaPartesCm2: number; consumoPorPedido: ConsumoFila[] };

export class ParteNestingRespuesta {
  @ApiProperty() id: string; @ApiProperty() nestingId: string; @ApiProperty() pedidoId: string; @ApiProperty() pedidoCodigo: string;
  @ApiProperty({ nullable: true }) preparacionDetalleId: string | null; @ApiProperty({ nullable: true }) preparacionParteId: string | null;
  @ApiProperty({ nullable: true }) disenoId: string | null; @ApiProperty({ nullable: true }) disenoNombre: string | null;
  @ApiProperty() numeroParte: number; @ApiProperty() anchoCm: number; @ApiProperty() largoCm: number; @ApiProperty() esRib: boolean;
  static desde(fila: ParteFila): ParteNestingRespuesta { return { id: fila.id, nestingId: fila.nestingId, pedidoId: fila.pedidoId, pedidoCodigo: fila.pedido.codigo, preparacionDetalleId: fila.preparacionProduccionDetalleId, preparacionParteId: fila.preparacionParteId, disenoId: fila.preparacionProduccionDetalle?.disenoId ?? null, disenoNombre: fila.preparacionProduccionDetalle?.diseno.nombre ?? null, numeroParte: fila.numeroParte, anchoCm: fila.anchoCm, largoCm: fila.largoCm, esRib: fila.esRib }; }
}

export class ConsumoPedidoNestingRespuesta {
  @ApiProperty() pedidoId: string; @ApiProperty() pedidoCodigo: string; @ApiProperty() partes: number; @ApiProperty() areaCm2: number; @ApiProperty() largoProporcionalCm: number;
}

export class NestingRespuesta {
  @ApiProperty() id: string; @ApiProperty() codigo: string; @ApiProperty() telaId: string; @ApiProperty() telaCodigo: string; @ApiProperty() telaEtiqueta: string;
  @ApiProperty() anchoImpresionCm: number; @ApiProperty() largoTotalCm: number; @ApiProperty() tienePreview: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: [ParteNestingRespuesta] }) partes: ParteNestingRespuesta[];
  @ApiProperty() areaPartesCm2: number;
  @ApiProperty({ type: [ConsumoPedidoNestingRespuesta] }) consumoPorPedido: ConsumoPedidoNestingRespuesta[];
  static desde(fila: NestingFila): NestingRespuesta { return { id: fila.id, codigo: fila.codigo, telaId: fila.telaId, telaCodigo: fila.tela.codigo, telaEtiqueta: fila.tela.etiqueta, anchoImpresionCm: fila.anchoImpresionCm, largoTotalCm: fila.largoTotalCm, tienePreview: fila.imagenPreviewUrl !== null, creadoEn: aIso(fila.creadoEn)!, partes: fila.partes.map((parte) => ParteNestingRespuesta.desde(parte)), areaPartesCm2: fila.areaPartesCm2, consumoPorPedido: fila.consumoPorPedido.map((item) => ({ ...item })) }; }
}

export class EnlacePreviewNestingRespuesta {
  @ApiProperty({ format: 'uri' }) url: string; @ApiProperty() expiraEnSegundos: number;
  static desde(fila: EnlacePreviewNestingRespuesta): EnlacePreviewNestingRespuesta { return { ...fila }; }
}
