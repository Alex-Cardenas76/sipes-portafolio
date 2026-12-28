import { ApiProperty } from '@nestjs/swagger';
import { Genero, PoliticaNumeracion, TipoJugador, TipoPrenda } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';
import { contarPrendas } from '../../prendas/cantidades-prendas';

type ExcepcionFila = {
  id: string; prendaId: string; atributoId: string; valorAtributoId: string; motivo: string | null; creadoEn: Date;
  atributo: { codigo: string; nombre: string };
  valor: { codigo: string; etiqueta: string };
};
type PersonalizacionFila = {
  id: string; prendaId: string; ubicacionId: string; contenido: string; creadoEn: Date;
  ubicacion: { codigo: string; nombre: string };
};
type PrendaFila = {
  id: string; participanteId: string; grupoId: string; tipoProductoId: string; tallaId: string | null; tallaShortId: string | null;
  disenoId: string | null; nombreEnPrenda: string | null; numero: string | null; genero: Genero; tipoPrenda: TipoPrenda;
  esArquero: boolean; politicaNumeracion: PoliticaNumeracion; observaciones: string | null; creadoEn: Date;
  talla: { codigo: string; etiqueta: string } | null;
  tallaShort: { codigo: string; etiqueta: string } | null;
  diseno: { nombre: string; tipoJugador: TipoJugador; activo: boolean } | null;
  excepciones: ExcepcionFila[];
  personalizaciones: PersonalizacionFila[];
};
type ParticipanteFila = { id: string; grupoId: string; nombrePersona: string; creadoEn: Date; prendas: PrendaFila[] };
type GrupoFila = {
  id: string; pedidoId: string; nombre: string; tipoProductoId: string; productosPermitidosIds?: string[]; cantidadContratada: number;
  politicaNumeracion: PoliticaNumeracion; observaciones: string | null; justificacionDiferenciaCantidad: string | null;
  corteValorId: string | null; corteValor: { codigo: string; etiqueta: string } | null;
  tipoProducto: { codigo: string; nombre: string; activo: boolean; cantidadCamisetas: number; cantidadShorts: number; cantidadParesMedias: number; cantidadFaldas: number };
  participantes: ParticipanteFila[];
  _count: { prendas: number; participantes: number };
};

export class ExcepcionEnGrupoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() prendaId: string;
  @ApiProperty() atributoId: string;
  @ApiProperty() atributoCodigo: string;
  @ApiProperty() atributoNombre: string;
  @ApiProperty() valorAtributoId: string;
  @ApiProperty() valorCodigo: string;
  @ApiProperty() valorEtiqueta: string;
  @ApiProperty({ nullable: true }) motivo: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;

  static desde(fila: ExcepcionFila): ExcepcionEnGrupoRespuesta {
    return { id: fila.id, prendaId: fila.prendaId, atributoId: fila.atributoId, atributoCodigo: fila.atributo.codigo, atributoNombre: fila.atributo.nombre, valorAtributoId: fila.valorAtributoId, valorCodigo: fila.valor.codigo, valorEtiqueta: fila.valor.etiqueta, motivo: fila.motivo, creadoEn: aIso(fila.creadoEn)! };
  }
}

export class PersonalizacionEnGrupoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() prendaId: string;
  @ApiProperty() ubicacionId: string;
  @ApiProperty() ubicacionCodigo: string;
  @ApiProperty() ubicacionNombre: string;
  @ApiProperty() contenido: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;

  static desde(fila: PersonalizacionFila): PersonalizacionEnGrupoRespuesta {
    return { id: fila.id, prendaId: fila.prendaId, ubicacionId: fila.ubicacionId, ubicacionCodigo: fila.ubicacion.codigo, ubicacionNombre: fila.ubicacion.nombre, contenido: fila.contenido, creadoEn: aIso(fila.creadoEn)! };
  }
}

export class PrendaEnGrupoRespuesta {
  @ApiProperty({ type: String, nullable: true }) corteValorId: string | null;
  @ApiProperty() id: string;
  @ApiProperty() participanteId: string;
  @ApiProperty() grupoId: string;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty({ nullable: true }) tallaId: string | null;
  @ApiProperty({ nullable: true }) tallaCodigo: string | null;
  @ApiProperty({ nullable: true }) tallaEtiqueta: string | null;
  @ApiProperty({ nullable: true }) tallaShortId: string | null;
  @ApiProperty({ nullable: true }) tallaShortCodigo: string | null;
  @ApiProperty({ nullable: true }) tallaShortEtiqueta: string | null;
  @ApiProperty({ nullable: true }) disenoId: string | null;
  @ApiProperty({ nullable: true }) disenoNombre: string | null;
  @ApiProperty({ enum: TipoJugador, nullable: true }) disenoTipoJugador: TipoJugador | null;
  @ApiProperty({ nullable: true }) disenoActivo: boolean | null;
  @ApiProperty({ nullable: true }) nombreEnPrenda: string | null;
  @ApiProperty({ nullable: true }) numero: string | null;
  @ApiProperty({ enum: Genero }) genero: Genero;
  @ApiProperty({ enum: TipoPrenda }) tipoPrenda: TipoPrenda;
  @ApiProperty() esArquero: boolean;
  @ApiProperty({ enum: PoliticaNumeracion }) politicaNumeracion: PoliticaNumeracion;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: [ExcepcionEnGrupoRespuesta] }) excepciones: ExcepcionEnGrupoRespuesta[];
  @ApiProperty({ type: [PersonalizacionEnGrupoRespuesta] }) personalizaciones: PersonalizacionEnGrupoRespuesta[];

  static desde(fila: PrendaFila & { corteValorId?: string | null }): PrendaEnGrupoRespuesta {
    return {
      corteValorId: fila.corteValorId ?? null,
      id: fila.id, participanteId: fila.participanteId, grupoId: fila.grupoId, tipoProductoId: fila.tipoProductoId,
      tallaId: fila.tallaId, tallaCodigo: fila.talla?.codigo ?? null, tallaEtiqueta: fila.talla?.etiqueta ?? null,
      tallaShortId: fila.tallaShortId, tallaShortCodigo: fila.tallaShort?.codigo ?? null, tallaShortEtiqueta: fila.tallaShort?.etiqueta ?? null,
      disenoId: fila.disenoId, disenoNombre: fila.diseno?.nombre ?? null, disenoTipoJugador: fila.diseno?.tipoJugador ?? null,
      disenoActivo: fila.diseno?.activo ?? null, nombreEnPrenda: fila.nombreEnPrenda, numero: fila.numero, genero: fila.genero,
      tipoPrenda: fila.tipoPrenda, esArquero: fila.esArquero, politicaNumeracion: fila.politicaNumeracion,
      observaciones: fila.observaciones,
      creadoEn: aIso(fila.creadoEn)!,
      excepciones: fila.excepciones.map((item) => ExcepcionEnGrupoRespuesta.desde(item)),
      personalizaciones: fila.personalizaciones.map((item) => PersonalizacionEnGrupoRespuesta.desde(item)),
    };
  }
}

export class ParticipanteEnGrupoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() grupoId: string;
  @ApiProperty() nombrePersona: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: [PrendaEnGrupoRespuesta] }) prendas: PrendaEnGrupoRespuesta[];

  static desde(fila: ParticipanteFila): ParticipanteEnGrupoRespuesta {
    return { id: fila.id, grupoId: fila.grupoId, nombrePersona: fila.nombrePersona, creadoEn: aIso(fila.creadoEn)!, prendas: fila.prendas.map((item) => PrendaEnGrupoRespuesta.desde(item)) };
  }
}

export class TipoProductoGrupoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() codigo: string;
  @ApiProperty() nombre: string;
  @ApiProperty() activo: boolean;
  @ApiProperty() cantidadCamisetas: number;
  @ApiProperty() cantidadShorts: number;
  @ApiProperty() cantidadParesMedias: number;
  @ApiProperty() cantidadFaldas: number;
}

export class CorteGrupoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() codigo: string;
  @ApiProperty() etiqueta: string;
}

export class ConteoGrupoRespuesta {
  @ApiProperty() participantes: number;
  @ApiProperty({ description: 'Todas las prendas del grupo, regalos y muestras incluidos; es igual a totalAPreparar' }) prendas: number;
  @ApiProperty({ description: 'Prendas de venta registradas: se comparan con la cantidad contratada del grupo' }) ventas: number;
  @ApiProperty({ description: 'Prendas de regalo; no cuentan para la cantidad contratada ni se cobran' }) regalos: number;
  @ApiProperty() muestras: number;
  @ApiProperty({ description: 'Ventas, regalos y muestras: lo que se prepara' }) totalAPreparar: number;
}

export class GrupoRespuesta {
  @ApiProperty({ type: [String] }) productosPermitidosIds: string[];
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty({ type: TipoProductoGrupoRespuesta }) tipoProducto: TipoProductoGrupoRespuesta;
  @ApiProperty() cantidadContratada: number;
  @ApiProperty({ enum: PoliticaNumeracion }) politicaNumeracion: PoliticaNumeracion;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty({ nullable: true }) justificacionDiferenciaCantidad: string | null;
  @ApiProperty({ type: String, nullable: true }) corteValorId: string | null;
  @ApiProperty({ type: CorteGrupoRespuesta, nullable: true }) corte: CorteGrupoRespuesta | null;
  @ApiProperty({ type: ConteoGrupoRespuesta }) conteo: ConteoGrupoRespuesta;
  @ApiProperty({ type: [ParticipanteEnGrupoRespuesta] }) participantes: ParticipanteEnGrupoRespuesta[];

  static desde(fila: GrupoFila): GrupoRespuesta {
    return {
      id: fila.id, pedidoId: fila.pedidoId, nombre: fila.nombre, tipoProductoId: fila.tipoProductoId, productosPermitidosIds: fila.productosPermitidosIds ?? [],
      tipoProducto: { id: fila.tipoProductoId, codigo: fila.tipoProducto.codigo, nombre: fila.tipoProducto.nombre, activo: fila.tipoProducto.activo, cantidadCamisetas: fila.tipoProducto.cantidadCamisetas, cantidadShorts: fila.tipoProducto.cantidadShorts, cantidadParesMedias: fila.tipoProducto.cantidadParesMedias, cantidadFaldas: fila.tipoProducto.cantidadFaldas },
      cantidadContratada: fila.cantidadContratada, politicaNumeracion: fila.politicaNumeracion, observaciones: fila.observaciones,
      justificacionDiferenciaCantidad: fila.justificacionDiferenciaCantidad,
      corteValorId: fila.corteValorId,
      corte: fila.corteValorId && fila.corteValor ? { id: fila.corteValorId, codigo: fila.corteValor.codigo, etiqueta: fila.corteValor.etiqueta } : null,
      conteo: { participantes: fila._count.participantes, prendas: fila._count.prendas, ...contarPrendas(fila.participantes.flatMap((participante) => participante.prendas)) },
      participantes: fila.participantes.map((item) => ParticipanteEnGrupoRespuesta.desde(item)),
    };
  }
}

export class EliminacionGrupoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;

  static desde(fila: EliminacionGrupoRespuesta): EliminacionGrupoRespuesta { return { id: fila.id, eliminado: fila.eliminado }; }
}
