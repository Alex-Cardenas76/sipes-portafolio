import { ApiProperty } from '@nestjs/swagger';
import { Diseno, ExcepcionPrenda, Genero, Participante, Personalizacion, PoliticaNumeracion, Prenda, TipoJugador, TipoPrenda } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

export class EnlaceClienteCreadoRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: String, format: 'date-time' }) expiraEn: string;
  @ApiProperty({ description: 'Token visible únicamente al crear o renovar el enlace' }) token: string;
  @ApiProperty({ format: 'uri' }) url: string;
  static desde(fila: { pedidoId: string; creadoEn: Date; expiraEn: Date; token: string; url: string }): EnlaceClienteCreadoRespuesta {
    return { pedidoId: fila.pedidoId, creadoEn: aIso(fila.creadoEn)!, expiraEn: aIso(fila.expiraEn)!, token: fila.token, url: fila.url };
  }
}

export class RevocacionEnlaceClienteRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty() revocados: number;
  static desde(fila: RevocacionEnlaceClienteRespuesta): RevocacionEnlaceClienteRespuesta { return { ...fila }; }
}

export class PedidoPortalClienteRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() codigo: string;
  @ApiProperty() estado: string;
}

type ExcepcionPortalFila = Pick<ExcepcionPrenda, 'id' | 'prendaId' | 'atributoId' | 'valorAtributoId' | 'motivo'> & {
  atributo?: { codigo: string; nombre: string };
  valor?: { codigo: string; etiqueta: string };
};
type PersonalizacionPortalFila = Pick<Personalizacion, 'id' | 'prendaId' | 'ubicacionId' | 'contenido'> & {
  ubicacion?: { codigo: string; nombre: string };
};
type PrendaPortalFila = Pick<Prenda, 'id' | 'participanteId' | 'grupoId' | 'tipoProductoId' | 'tallaId' | 'tallaShortId' | 'disenoId' | 'nombreEnPrenda' | 'numero' | 'genero' | 'tipoPrenda' | 'esArquero' | 'politicaNumeracion'> & {
  corteValorId?: string | null;
  talla?: { codigo: string } | null;
  tallaShort?: { codigo: string } | null;
  diseno?: Pick<Diseno, 'nombre' | 'tipoJugador'> & { versionAprobada?: { id: string } | null } | null;
  excepciones?: ExcepcionPortalFila[];
  personalizaciones?: PersonalizacionPortalFila[];
};
type ParticipantePortalFila = Pick<Participante, 'id' | 'grupoId' | 'nombrePersona'> & { prendas?: PrendaPortalFila[] };
type ProductoPermitidoPortal = { id: string; codigo: string; nombre: string; cantidadShorts: number };

type GrupoPortalFila = {
  productosPermitidos?: ProductoPermitidoPortal[];
  id: string; nombre: string; tipoProductoId: string; productosPermitidosIds?: string[]; cantidadContratada: number; politicaNumeracion: PoliticaNumeracion; observaciones: string | null;
  corteValorId?: string | null;
  tipoProducto: { codigo: string; nombre: string };
  participantes: ParticipantePortalFila[];
};

export class ExcepcionPortalRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() prendaId: string;
  @ApiProperty() atributoId: string;
  @ApiProperty() valorAtributoId: string;
  @ApiProperty({ nullable: true }) motivo: string | null;
  @ApiProperty({ required: false }) atributoCodigo?: string;
  @ApiProperty({ required: false }) atributoNombre?: string;
  @ApiProperty({ required: false }) valorCodigo?: string;
  @ApiProperty({ required: false }) valorEtiqueta?: string;
  static desde(fila: ExcepcionPortalFila): ExcepcionPortalRespuesta {
    return { id: fila.id, prendaId: fila.prendaId, atributoId: fila.atributoId, valorAtributoId: fila.valorAtributoId, motivo: fila.motivo, ...(fila.atributo ? { atributoCodigo: fila.atributo.codigo, atributoNombre: fila.atributo.nombre } : {}), ...(fila.valor ? { valorCodigo: fila.valor.codigo, valorEtiqueta: fila.valor.etiqueta } : {}) };
  }
}

export class PersonalizacionPortalRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() prendaId: string;
  @ApiProperty() ubicacionId: string;
  @ApiProperty() contenido: string;
  @ApiProperty({ required: false }) ubicacionCodigo?: string;
  @ApiProperty({ required: false }) ubicacionNombre?: string;
  static desde(fila: PersonalizacionPortalFila): PersonalizacionPortalRespuesta {
    return { id: fila.id, prendaId: fila.prendaId, ubicacionId: fila.ubicacionId, contenido: fila.contenido, ...(fila.ubicacion ? { ubicacionCodigo: fila.ubicacion.codigo, ubicacionNombre: fila.ubicacion.nombre } : {}) };
  }
}

export class PrendaPortalRespuesta {
  @ApiProperty({ type: String, nullable: true }) corteValorId: string | null;
  @ApiProperty() id: string;
  @ApiProperty() participanteId: string;
  @ApiProperty() grupoId: string;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty({ nullable: true }) tallaId: string | null;
  @ApiProperty({ nullable: true }) tallaCodigo: string | null;
  @ApiProperty({ nullable: true }) tallaShortId: string | null;
  @ApiProperty({ nullable: true }) tallaShortCodigo: string | null;
  @ApiProperty({ nullable: true }) disenoId: string | null;
  @ApiProperty({ nullable: true }) disenoNombre: string | null;
  @ApiProperty({ enum: TipoJugador, nullable: true }) disenoTipoJugador: TipoJugador | null;
  @ApiProperty({ nullable: true }) versionAprobadaId: string | null;
  @ApiProperty({ nullable: true }) nombreEnPrenda: string | null;
  @ApiProperty({ nullable: true }) numero: string | null;
  @ApiProperty({ enum: Genero }) genero: Genero;
  @ApiProperty({ enum: TipoPrenda }) tipoPrenda: TipoPrenda;
  @ApiProperty() esArquero: boolean;
  @ApiProperty({ enum: PoliticaNumeracion }) politicaNumeracion: PoliticaNumeracion;
  @ApiProperty({ type: [ExcepcionPortalRespuesta] }) excepciones: ExcepcionPortalRespuesta[];
  @ApiProperty({ type: [PersonalizacionPortalRespuesta] }) personalizaciones: PersonalizacionPortalRespuesta[];

  static desde(fila: PrendaPortalFila): PrendaPortalRespuesta {
    return {
      corteValorId: fila.corteValorId ?? null,
      id: fila.id, participanteId: fila.participanteId, grupoId: fila.grupoId, tipoProductoId: fila.tipoProductoId,
      tallaId: fila.tallaId, tallaCodigo: fila.talla?.codigo ?? null, tallaShortId: fila.tallaShortId,
      tallaShortCodigo: fila.tallaShort?.codigo ?? null, disenoId: fila.disenoId, disenoNombre: fila.diseno?.nombre ?? null,
      disenoTipoJugador: fila.diseno?.tipoJugador ?? null, versionAprobadaId: fila.diseno?.versionAprobada?.id ?? null,
      nombreEnPrenda: fila.nombreEnPrenda, numero: fila.numero, genero: fila.genero, tipoPrenda: fila.tipoPrenda,
      esArquero: fila.esArquero, politicaNumeracion: fila.politicaNumeracion,
      excepciones: (fila.excepciones ?? []).map((item) => ExcepcionPortalRespuesta.desde(item)),
      personalizaciones: (fila.personalizaciones ?? []).map((item) => PersonalizacionPortalRespuesta.desde(item)),
    };
  }
}

export class ParticipantePortalRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() grupoId: string;
  @ApiProperty() nombrePersona: string;
  @ApiProperty({ type: [PrendaPortalRespuesta] }) prendas: PrendaPortalRespuesta[];
  static desde(fila: ParticipantePortalFila): ParticipantePortalRespuesta { return { id: fila.id, grupoId: fila.grupoId, nombrePersona: fila.nombrePersona, prendas: (fila.prendas ?? []).map((item) => PrendaPortalRespuesta.desde(item)) }; }
}

export class ProductoPermitidoPortalRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() codigo: string;
  @ApiProperty() nombre: string;
  @ApiProperty() cantidadShorts: number;
}

export class GrupoPortalRespuesta {
  @ApiProperty({ type: [ProductoPermitidoPortalRespuesta] }) productosPermitidos: ProductoPermitidoPortalRespuesta[];
  @ApiProperty({ type: [String] }) productosPermitidosIds: string[];
  @ApiProperty() cortePorPrenda: boolean;
  @ApiProperty() id: string;
  @ApiProperty() nombre: string;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty() tipoProductoCodigo: string;
  @ApiProperty() tipoProductoNombre: string;
  @ApiProperty() cantidadContratada: number;
  @ApiProperty({ enum: PoliticaNumeracion }) politicaNumeracion: PoliticaNumeracion;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty({ type: [ParticipantePortalRespuesta] }) participantes: ParticipantePortalRespuesta[];
  static desde(fila: GrupoPortalFila): GrupoPortalRespuesta { return { cortePorPrenda: fila.corteValorId === null, id: fila.id, nombre: fila.nombre, tipoProductoId: fila.tipoProductoId, productosPermitidosIds: fila.productosPermitidosIds ?? [], productosPermitidos: fila.productosPermitidos ?? [], tipoProductoCodigo: fila.tipoProducto.codigo, tipoProductoNombre: fila.tipoProducto.nombre, cantidadContratada: fila.cantidadContratada, politicaNumeracion: fila.politicaNumeracion, observaciones: fila.observaciones, participantes: fila.participantes.map((item) => ParticipantePortalRespuesta.desde(item)) }; }
}

type ValorConfiguracionPortalFila = {
  atributoId: string;
  valorAtributoId: string;
  atributo: { codigo: string; nombre: string };
  valor: { codigo: string; etiqueta: string };
};
type DisenoPortalFila = Pick<Diseno, 'id' | 'nombre' | 'tipoJugador' | 'versionAprobadaId'> & {
  productosPermitidos?: Array<{ tipoProductoId: string }>;
  configuracion?: { valores: ValorConfiguracionPortalFila[] } | null;
};

export class ValorConfiguracionPortalRespuesta {
  @ApiProperty() atributoId: string;
  @ApiProperty({ example: 'TELA' }) atributoCodigo: string;
  @ApiProperty({ example: 'Tela' }) atributoNombre: string;
  @ApiProperty({ description: 'Valor que el diseño ya tiene para ese atributo: una excepción debe elegir otro distinto' }) valorAtributoId: string;
  @ApiProperty({ example: 'DRY_FIT' }) valorCodigo: string;
  @ApiProperty({ example: 'Dry Fit' }) valorEtiqueta: string;
}

export class DisenoPortalRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ enum: TipoJugador }) tipoJugador: TipoJugador;
  @ApiProperty({ nullable: true }) versionAprobadaId: string | null;
  @ApiProperty({ type: [String], description: 'Tipos de producto donde el diseño puede usarse' }) tiposProductoIds: string[];
  @ApiProperty({ type: [ValorConfiguracionPortalRespuesta], description: 'Configuración técnica del diseño: el valor que tiene cada atributo (vacío si aún no está configurado)' })
  configuracion: ValorConfiguracionPortalRespuesta[];
  static desde(fila: DisenoPortalFila): DisenoPortalRespuesta {
    return {
      id: fila.id, nombre: fila.nombre, tipoJugador: fila.tipoJugador, versionAprobadaId: fila.versionAprobadaId,
      tiposProductoIds: (fila.productosPermitidos ?? []).map((item) => item.tipoProductoId),
      configuracion: (fila.configuracion?.valores ?? []).map((v) => ({
        atributoId: v.atributoId, atributoCodigo: v.atributo.codigo, atributoNombre: v.atributo.nombre,
        valorAtributoId: v.valorAtributoId, valorCodigo: v.valor.codigo, valorEtiqueta: v.valor.etiqueta,
      })),
    };
  }
}

export class ListaPortalClienteRespuesta {
  @ApiProperty({ type: String, format: 'date-time' }) expiraEn: string;
  @ApiProperty({ type: PedidoPortalClienteRespuesta }) pedido: PedidoPortalClienteRespuesta;
  @ApiProperty({ type: [GrupoPortalRespuesta] }) grupos: GrupoPortalRespuesta[];
  @ApiProperty({ type: [DisenoPortalRespuesta], description: 'Diseños activos del pedido, para elegir uno al agregar una prenda' }) disenos: DisenoPortalRespuesta[];
  static desde(fila: { enlace: { expiraEn: Date }; pedido: PedidoPortalClienteRespuesta; grupos: GrupoPortalFila[]; disenos?: DisenoPortalFila[] }): ListaPortalClienteRespuesta {
    return {
      expiraEn: aIso(fila.enlace.expiraEn)!, pedido: { id: fila.pedido.id, codigo: fila.pedido.codigo, estado: fila.pedido.estado },
      grupos: fila.grupos.map((grupo) => GrupoPortalRespuesta.desde(grupo)),
      disenos: (fila.disenos ?? []).map((diseno) => DisenoPortalRespuesta.desde(diseno)),
    };
  }
}

export class ImagenMockupPortalRespuesta {
  @ApiProperty({ format: 'uri' }) url: string;
  @ApiProperty() expiraEnSegundos: number;
  static desde(fila: ImagenMockupPortalRespuesta): ImagenMockupPortalRespuesta { return { ...fila }; }
}

export class ConfirmacionListaPortalRespuesta {
  @ApiProperty({ type: PedidoPortalClienteRespuesta }) pedido: PedidoPortalClienteRespuesta;
  @ApiProperty({ example: 'LISTA' }) bloque: string;
  @ApiProperty({ example: 'CERRADO' }) estado: string;
  @ApiProperty({ example: 'CLIENTE_ENLACE' }) canal: string;
  @ApiProperty() versionId: string;
  static desde(fila: ConfirmacionListaPortalRespuesta): ConfirmacionListaPortalRespuesta { return { pedido: { ...fila.pedido }, bloque: fila.bloque, estado: fila.estado, canal: fila.canal, versionId: fila.versionId }; }
}

export class EliminacionPortalRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;
  static desde(fila: EliminacionPortalRespuesta): EliminacionPortalRespuesta { return { ...fila }; }
}
