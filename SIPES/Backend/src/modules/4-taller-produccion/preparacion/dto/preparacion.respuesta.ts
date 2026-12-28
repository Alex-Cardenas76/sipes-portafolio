import { ApiProperty } from '@nestjs/swagger';
import { EstadoPreparacionProduccion, PreparacionParte, PreparacionProduccion, PreparacionProduccionDetalle } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';
import { ResumenBanderola } from '../../banderolas/banderola-regalo';
import { BanderolaRespuesta } from '../../banderolas/dto/banderola.dto';

type DetalleFila = Pick<PreparacionProduccionDetalle, 'id' | 'preparacionProduccionId' | 'disenoId' | 'telaValorId' | 'anchoCm' | 'largoCm'> & { diseno: { id: string; nombre: string }; telaValor: { id: string; codigo: string; etiqueta: string } };
type ParteFila = Pick<PreparacionParte, 'id' | 'numero' | 'tipo' | 'telaValorId' | 'anchoCm' | 'largoCm' | 'imagenPreviewUrl' | 'heredadaDeParteId' | 'pendienteVerificacion' | 'banderolaNumero'> & { telaValor: { id: string; codigo: string; etiqueta: string } | null };
type PreparacionFila = Pick<PreparacionProduccion, 'id' | 'pedidoId' | 'numero' | 'estado' | 'formato' | 'creadoEn' | 'enviadoEn' | 'revisadoEn' | 'comentarioRevision' | 'heredaDeId'> & { enlaceCorel?: string | null; enlaceZipTiff?: string | null; detalles: DetalleFila[]; partes: ParteFila[]; versionBloqueDiseno: { id: string; numero: number }; versionBloqueLista: { id: string; numero: number }; disenosPendientes?: Array<{ id: string; nombre: string } | null>; banderolas?: ResumenBanderola[]; telasPedido?: Array<{ id: string; codigo: string; etiqueta: string }>; cortes?: Array<{ codigo: string; etiqueta: string; prendas: number; excepciones: number }> };

export class PartePreparacionRespuesta {
  @ApiProperty() id: string; @ApiProperty() numero: number;
  @ApiProperty({ enum: ['TELA', 'RIB', 'BANDEROLA'] }) tipo: string;
  @ApiProperty({ nullable: true, description: 'Número de la banderola de regalo a la que corresponde, solo en las partes BANDEROLA' }) banderolaNumero: number | null;
  @ApiProperty({ nullable: true }) telaValorId: string | null;
  @ApiProperty({ nullable: true }) telaEtiqueta: string | null;
  @ApiProperty() anchoCm: number; @ApiProperty() largoCm: number;
  @ApiProperty() tienePreview: boolean;
  @ApiProperty({ description: 'Verdadero si la parte viene de la preparación anterior, que una reapertura dejó invalidada' }) heredada: boolean;
  @ApiProperty({ description: 'Verdadero mientras el diseñador no la haya verificado ni corregido; impide enviar la preparación a revisión' }) pendienteVerificacion: boolean;
  static desde(fila: ParteFila): PartePreparacionRespuesta { return { id: fila.id, numero: fila.numero, tipo: fila.tipo, banderolaNumero: fila.banderolaNumero, telaValorId: fila.telaValorId, telaEtiqueta: fila.telaValor?.etiqueta ?? null, anchoCm: fila.anchoCm, largoCm: fila.largoCm, tienePreview: !!fila.imagenPreviewUrl, heredada: fila.heredadaDeParteId !== null, pendienteVerificacion: fila.pendienteVerificacion }; }
}

export class TelaPreparacionRespuesta { @ApiProperty() id: string; @ApiProperty() codigo: string; @ApiProperty() etiqueta: string; }

export class ResumenTelaPreparacionRespuesta {
  @ApiProperty() telaValorId: string; @ApiProperty() telaEtiqueta: string;
  @ApiProperty() partes: number; @ApiProperty() largoTotalCm: number;
}

export class ResumenPartesPreparacionRespuesta {
  @ApiProperty() totalPartes: number; @ApiProperty() largoTotalCm: number;
  @ApiProperty() partesRib: number; @ApiProperty() largoRibCm: number;
  @ApiProperty({ type: [ResumenTelaPreparacionRespuesta] }) telas: ResumenTelaPreparacionRespuesta[];
  static desde(partes: ParteFila[]): ResumenPartesPreparacionRespuesta {
    const porTela = new Map<string, ResumenTelaPreparacionRespuesta>();
    let partesRib = 0;
    let largoRibCm = 0;
    for (const parte of partes) {
      if (parte.tipo === 'RIB') { partesRib += 1; largoRibCm += parte.largoCm; continue; }
      if (parte.tipo === 'BANDEROLA') continue;
      const tela = porTela.get(parte.telaValorId!) ?? { telaValorId: parte.telaValorId!, telaEtiqueta: parte.telaValor?.etiqueta ?? '', partes: 0, largoTotalCm: 0 };
      tela.partes += 1;
      tela.largoTotalCm += parte.largoCm;
      porTela.set(tela.telaValorId, tela);
    }
    const telas = [...porTela.values()].sort((a, b) => a.telaEtiqueta.localeCompare(b.telaEtiqueta));
    return { totalPartes: partes.length, largoTotalCm: telas.reduce((suma, tela) => suma + tela.largoTotalCm, 0) + largoRibCm, partesRib, largoRibCm, telas };
  }
}

export class CortePreparacionRespuesta {
  @ApiProperty({ example: 'ENTALLADO' }) codigo: string;
  @ApiProperty({ example: 'Entallado' }) etiqueta: string;
  @ApiProperty({ description: 'Prendas de la versión aceptada que se fabrican con este corte' }) prendas: number;
  @ApiProperty({ description: 'De esas prendas, cuántas tienen un corte distinto del de su grupo' }) excepciones: number;
}

export class ReferenciaCierrePreparacionRespuesta { @ApiProperty() id: string; @ApiProperty() numero: number; }
export class DisenoPendientePreparacionRespuesta { @ApiProperty() id: string; @ApiProperty() nombre: string; }

export class DetallePreparacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() preparacionId: string;
  @ApiProperty() disenoId: string;
  @ApiProperty() disenoNombre: string;
  @ApiProperty() telaValorId: string;
  @ApiProperty() telaCodigo: string;
  @ApiProperty() telaEtiqueta: string;
  @ApiProperty() anchoCm: number;
  @ApiProperty() largoCm: number;
  @ApiProperty({ example: true }) tienePreview: boolean;
  static desde(fila: DetalleFila): DetallePreparacionRespuesta { return { id: fila.id, preparacionId: fila.preparacionProduccionId, disenoId: fila.disenoId, disenoNombre: fila.diseno.nombre, telaValorId: fila.telaValorId, telaCodigo: fila.telaValor.codigo, telaEtiqueta: fila.telaValor.etiqueta, anchoCm: fila.anchoCm, largoCm: fila.largoCm, tienePreview: true }; }
}

export class PreparacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() numero: number;
  @ApiProperty({ enum: ['LEGADO', 'PARTES'] }) formato: string;
  @ApiProperty({ enum: EstadoPreparacionProduccion }) estado: EstadoPreparacionProduccion;
  @ApiProperty({ type: ReferenciaCierrePreparacionRespuesta }) cierreDiseno: ReferenciaCierrePreparacionRespuesta;
  @ApiProperty({ type: ReferenciaCierrePreparacionRespuesta }) cierreLista: ReferenciaCierrePreparacionRespuesta;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) enviadoEn: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) revisadoEn: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uri' }) enlaceCorel: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uri' }) enlaceZipTiff: string | null;
  @ApiProperty({ nullable: true }) comentarioRevision: string | null;
  @ApiProperty({ type: [DetallePreparacionRespuesta] }) detalles: DetallePreparacionRespuesta[];
  @ApiProperty({ type: [PartePreparacionRespuesta] }) partes: PartePreparacionRespuesta[];
  @ApiProperty({ nullable: true, description: 'Preparación invalidada por una reapertura de la que se conservaron las partes técnicas' }) heredaDeId: string | null;
  @ApiProperty({ description: 'Partes heredadas que el diseñador aún debe verificar o corregir antes de enviar a revisión' }) partesPendientesVerificacion: number;
  @ApiProperty({ type: [TelaPreparacionRespuesta], description: 'Telas de las prendas de la versión aceptada de la Lista y el Diseño (no de las prendas vivas)' }) telasPedido: TelaPreparacionRespuesta[];
  @ApiProperty({ type: [CortePreparacionRespuesta], description: 'Cortes efectivos de las prendas de la versión aceptada: el de su grupo o la excepción de la prenda' }) cortes: CortePreparacionRespuesta[];
  @ApiProperty({ type: ResumenPartesPreparacionRespuesta }) resumenPartes: ResumenPartesPreparacionRespuesta;
  @ApiProperty({ type: [BanderolaRespuesta], description: 'Banderolas de regalo acordadas con su referencia y su parte; vacío si el pedido no las incluye, y entonces no se muestra la sección ni se aplican sus validaciones' }) banderolas: BanderolaRespuesta[];
  @ApiProperty({ type: [DisenoPendientePreparacionRespuesta] }) disenosPendientes: DisenoPendientePreparacionRespuesta[];
  static desde(fila: PreparacionFila): PreparacionRespuesta { return { id: fila.id, pedidoId: fila.pedidoId, numero: fila.numero, formato: fila.formato, estado: fila.estado, cierreDiseno: { ...fila.versionBloqueDiseno }, cierreLista: { ...fila.versionBloqueLista }, creadoEn: aIso(fila.creadoEn)!, enviadoEn: aIso(fila.enviadoEn), revisadoEn: aIso(fila.revisadoEn), comentarioRevision: fila.comentarioRevision, enlaceCorel: fila.enlaceCorel ?? null, enlaceZipTiff: fila.enlaceZipTiff ?? null, detalles: fila.detalles.map((item) => DetallePreparacionRespuesta.desde(item)), partes: fila.partes.map((item) => PartePreparacionRespuesta.desde(item)), heredaDeId: fila.heredaDeId, partesPendientesVerificacion: fila.partes.filter((item) => item.pendienteVerificacion).length, telasPedido: fila.telasPedido ?? [], cortes: (fila.cortes ?? []).map((corte) => ({ ...corte })), resumenPartes: ResumenPartesPreparacionRespuesta.desde(fila.partes), banderolas: (fila.banderolas ?? []).map((banderola) => ({ ...banderola })), disenosPendientes: (fila.disenosPendientes ?? []).filter((item): item is { id: string; nombre: string } => item !== null).map((item) => ({ ...item })) }; }
}

export class EnlacePreviewPreparacionRespuesta {
  @ApiProperty({ format: 'uri' }) url: string;
  @ApiProperty() expiraEnSegundos: number;
  static desde(fila: EnlacePreviewPreparacionRespuesta): EnlacePreviewPreparacionRespuesta { return { ...fila }; }
}
