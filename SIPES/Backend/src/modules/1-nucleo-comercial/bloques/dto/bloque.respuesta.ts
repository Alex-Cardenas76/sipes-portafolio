import { ApiProperty } from '@nestjs/swagger';
import { AcuseVersionBloque, AreaAcuse, BloquePedido, CanalCierre, EstadoBloque, TipoBloque, VersionBloque } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type AcuseFila = Pick<AcuseVersionBloque, 'area' | 'acusadoEn'>;
type VersionFila = Pick<VersionBloque, 'id' | 'numero' | 'canalCierre' | 'cerradoEn' | 'motivoCierre'> & {
  acuses?: AcuseFila[];
};
type PersonaFila = { id: string; nombre: string } | null;
type BloqueFila = Pick<
  BloquePedido,
  'id' | 'tipo' | 'estado' | 'canalCierre' | 'cerradoEn' | 'reabiertoEn' | 'motivoReapertura'
> & {
  cerradoPorUsuario?: PersonaFila;
  reabiertoPor?: PersonaFila;
  versiones?: VersionFila[];
};
type PendientesFila = {
  pedidoId: string;
  alertaTallerActiva: boolean;
  totalPendientes: number;
  versiones: Array<{
    id: string;
    bloqueId: string;
    tipoBloque: TipoBloque;
    numero: number;
    motivoReapertura: string | null;
    cerradoEn: Date;
    acuses: AcuseFila[];
    areasPendientes: AreaAcuse[];
  }>;
};

export class AcuseRespuesta {
  @ApiProperty({ enum: AreaAcuse }) area: AreaAcuse;
  @ApiProperty({ type: String, format: 'date-time' }) acusadoEn: string;

  static desde(acuse: AcuseFila): AcuseRespuesta {
    return { area: acuse.area, acusadoEn: aIso(acuse.acusadoEn) };
  }
}

export class VersionBloqueRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'Consecutivo dentro del bloque, desde 1', example: 1 }) numero: number;
  @ApiProperty({ enum: CanalCierre }) canalCierre: CanalCierre;
  @ApiProperty({ type: String, format: 'date-time' }) cerradoEn: string;
  @ApiProperty({ nullable: true }) motivoCierre: string | null;
  @ApiProperty({ type: [AcuseRespuesta] }) acuses: AcuseRespuesta[];

  static desde(version: VersionFila): VersionBloqueRespuesta {
    return {
      id: version.id,
      numero: version.numero,
      canalCierre: version.canalCierre,
      cerradoEn: aIso(version.cerradoEn),
      motivoCierre: version.motivoCierre,
      acuses: (version.acuses ?? []).map((acuse) => AcuseRespuesta.desde(acuse)),
    };
  }
}

class PersonaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() nombre: string;
}

export class BloqueRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ enum: TipoBloque }) tipo: TipoBloque;
  @ApiProperty({ enum: EstadoBloque }) estado: EstadoBloque;
  @ApiProperty({ enum: CanalCierre, nullable: true }) canalCierre: CanalCierre | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) cerradoEn: string | null;
  @ApiProperty({ type: PersonaRespuesta, nullable: true, description: 'Nulo si cerró el enlace o el sistema' })
  cerradoPor: PersonaRespuesta | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) reabiertoEn: string | null;
  @ApiProperty({ type: PersonaRespuesta, nullable: true }) reabiertoPor: PersonaRespuesta | null;
  @ApiProperty({ nullable: true }) motivoReapertura: string | null;
  @ApiProperty({ type: [VersionBloqueRespuesta], description: 'Las cinco versiones más recientes, de la más nueva a la más antigua' })
  versiones: VersionBloqueRespuesta[];

  static desde(bloque: BloqueFila): BloqueRespuesta {
    return {
      id: bloque.id,
      tipo: bloque.tipo,
      estado: bloque.estado,
      canalCierre: bloque.canalCierre,
      cerradoEn: aIso(bloque.cerradoEn),
      cerradoPor: bloque.cerradoPorUsuario
        ? { id: bloque.cerradoPorUsuario.id, nombre: bloque.cerradoPorUsuario.nombre }
        : null,
      reabiertoEn: aIso(bloque.reabiertoEn),
      reabiertoPor: bloque.reabiertoPor ? { id: bloque.reabiertoPor.id, nombre: bloque.reabiertoPor.nombre } : null,
      motivoReapertura: bloque.motivoReapertura,
      versiones: (bloque.versiones ?? []).map((version) => VersionBloqueRespuesta.desde(version)),
    };
  }
}

export class CierreBloqueRespuesta {
  @ApiProperty({ description: 'ID de la VersionBloque creada' }) versionId: string;
  @ApiProperty({ type: [BloqueRespuesta] }) bloques: BloqueRespuesta[];

  static desde(resultado: { versionId: string; bloques: BloqueFila[] }): CierreBloqueRespuesta {
    return { versionId: resultado.versionId, bloques: resultado.bloques.map((bloque) => BloqueRespuesta.desde(bloque)) };
  }
}

export class AcusarReciboRespuesta {
  @ApiProperty({ description: 'Verdadero si esa área ya había acusado esta versión' }) yaAcusado: boolean;
  @ApiProperty({ enum: AreaAcuse }) area: AreaAcuse;
  @ApiProperty({ type: AcuseRespuesta }) acuse: AcuseRespuesta;

  static desde(resultado: { yaAcusado: boolean; area: AreaAcuse; acuse: AcuseFila }): AcusarReciboRespuesta {
    return { yaAcusado: resultado.yaAcusado, area: resultado.area, acuse: AcuseRespuesta.desde(resultado.acuse) };
  }
}

export class VersionPendienteAcuseRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() bloqueId: string;
  @ApiProperty({ enum: TipoBloque }) tipoBloque: TipoBloque;
  @ApiProperty() numero: number;
  @ApiProperty({ nullable: true }) motivoReapertura: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) cerradoEn: string;
  @ApiProperty({ type: [AcuseRespuesta] }) acuses: AcuseRespuesta[];
  @ApiProperty({ enum: AreaAcuse, isArray: true }) areasPendientes: AreaAcuse[];
}

export class PendientesAcuseRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ description: 'Verdadero si el pedido ya tiene partes en nesting' }) alertaTallerActiva: boolean;
  @ApiProperty() totalPendientes: number;
  @ApiProperty({ type: [VersionPendienteAcuseRespuesta] }) versiones: VersionPendienteAcuseRespuesta[];

  static desde(resultado: PendientesFila): PendientesAcuseRespuesta {
    return {
      pedidoId: resultado.pedidoId,
      alertaTallerActiva: resultado.alertaTallerActiva,
      totalPendientes: resultado.totalPendientes,
      versiones: resultado.versiones.map((version) => ({
        id: version.id,
        bloqueId: version.bloqueId,
        tipoBloque: version.tipoBloque,
        numero: version.numero,
        motivoReapertura: version.motivoReapertura,
        cerradoEn: aIso(version.cerradoEn),
        acuses: version.acuses.map((acuse) => AcuseRespuesta.desde(acuse)),
        areasPendientes: version.areasPendientes,
      })),
    };
  }
}

class CambioSnapshotRespuesta {
  @ApiProperty({ example: 'datos.grupos[id=g1].participantes[id=p1].prendas[id=pr1].numero' }) ruta: string;
  @ApiProperty({
    description: 'Valor en la versión «desde»',
    nullable: true,
    oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }],
    example: '10',
  })
  antes: unknown;
  @ApiProperty({
    description: 'Valor en la versión «hasta»',
    nullable: true,
    oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }],
    example: '7',
  })
  despues: unknown;
}

export class ComparacionVersionesRespuesta {
  @ApiProperty({ enum: TipoBloque }) tipo: TipoBloque;
  @ApiProperty() desde: number;
  @ApiProperty() hasta: number;
  @ApiProperty({ type: [String] }) agregados: string[];
  @ApiProperty({ type: [String] }) eliminados: string[];
  @ApiProperty({ type: [CambioSnapshotRespuesta] }) modificados: CambioSnapshotRespuesta[];
}
