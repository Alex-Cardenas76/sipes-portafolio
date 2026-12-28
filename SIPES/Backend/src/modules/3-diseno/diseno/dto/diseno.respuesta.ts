import { ApiProperty } from '@nestjs/swagger';
import { CanalAprobacion, EstadoDisenoVersion, RolColorDiseno, TipoJugador } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type ProductoFila = {
  tipoProductoId: string;
  tipoProducto: { codigo: string; nombre: string; activo: boolean };
};
type ConfiguracionValorFila = {
  id: string;
  atributoId: string;
  valorAtributoId: string;
  atributo: { codigo: string; nombre: string };
  valor: { codigo: string; etiqueta: string };
};
type ColorVersionFila = {
  id: string;
  colorPedidoId: string;
  nombreCongelado: string;
  codigoHexCongelado: string | null;
  referenciaFisicaCongelada: string | null;
  cmykCCongelado: number | null;
  cmykMCongelado: number | null;
  cmykYCongelado: number | null;
  cmykKCongelado: number | null;
  rol: RolColorDiseno;
  rolDetalle: string | null;
  orden: number;
};
type VersionFila = {
  id: string;
  disenoId: string;
  numero: number;
  estado: EstadoDisenoVersion;
  creadoEn: Date;
  propuestoEn: Date | null;
  aprobadoEn: Date | null;
  canalAprobacion: CanalAprobacion | null;
  rechazadoEn: Date | null;
  motivoRechazo: string | null;
  congeladaEn: Date | null;
  colores?: ColorVersionFila[];
};
type DisenoFila = {
  id: string;
  pedidoId: string;
  nombre: string;
  tipoJugador: TipoJugador;
  activo: boolean;
  versionAprobadaId: string | null;
  creadoEn: Date;
  productosPermitidos?: ProductoFila[];
  configuracion?: { id: string; valores: ConfiguracionValorFila[] } | null;
  versiones?: VersionFila[];
};
type ColorPedidoFila = {
  id: string;
  pedidoId: string;
  nombre: string;
  codigoHex: string | null;
  referenciaFisica: string | null;
  cmykC: number | null;
  cmykM: number | null;
  cmykY: number | null;
  cmykK: number | null;
};

export class ProductoCompatibleDisenoRespuesta {
  @ApiProperty() tipoProductoId: string;
  @ApiProperty() codigo: string;
  @ApiProperty() nombre: string;
  @ApiProperty() activo: boolean;

  static desde(fila: ProductoFila): ProductoCompatibleDisenoRespuesta {
    return { tipoProductoId: fila.tipoProductoId, codigo: fila.tipoProducto.codigo, nombre: fila.tipoProducto.nombre, activo: fila.tipoProducto.activo };
  }
}

export class ValorConfiguracionDisenoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() atributoId: string;
  @ApiProperty() atributoCodigo: string;
  @ApiProperty() atributoNombre: string;
  @ApiProperty() valorAtributoId: string;
  @ApiProperty() valorCodigo: string;
  @ApiProperty() valorEtiqueta: string;

  static desde(fila: ConfiguracionValorFila): ValorConfiguracionDisenoRespuesta {
    return {
      id: fila.id,
      atributoId: fila.atributoId,
      atributoCodigo: fila.atributo.codigo,
      atributoNombre: fila.atributo.nombre,
      valorAtributoId: fila.valorAtributoId,
      valorCodigo: fila.valor.codigo,
      valorEtiqueta: fila.valor.etiqueta,
    };
  }
}

export class ConfiguracionDisenoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ type: [ValorConfiguracionDisenoRespuesta] }) valores: ValorConfiguracionDisenoRespuesta[];

  static desde(fila: NonNullable<DisenoFila['configuracion']>): ConfiguracionDisenoRespuesta {
    return { id: fila.id, valores: fila.valores.map((valor) => ValorConfiguracionDisenoRespuesta.desde(valor)) };
  }
}

export class ColorVersionDisenoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() colorPedidoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ nullable: true }) codigoHex: string | null;
  @ApiProperty({ nullable: true }) referenciaFisica: string | null;
  @ApiProperty({ nullable: true }) cmykC: number | null;
  @ApiProperty({ nullable: true }) cmykM: number | null;
  @ApiProperty({ nullable: true }) cmykY: number | null;
  @ApiProperty({ nullable: true }) cmykK: number | null;
  @ApiProperty({ enum: RolColorDiseno }) rol: RolColorDiseno;
  @ApiProperty({ nullable: true }) rolDetalle: string | null;
  @ApiProperty() orden: number;

  static desde(fila: ColorVersionFila): ColorVersionDisenoRespuesta {
    return {
      id: fila.id,
      colorPedidoId: fila.colorPedidoId,
      nombre: fila.nombreCongelado,
      codigoHex: fila.codigoHexCongelado,
      referenciaFisica: fila.referenciaFisicaCongelada,
      cmykC: fila.cmykCCongelado,
      cmykM: fila.cmykMCongelado,
      cmykY: fila.cmykYCongelado,
      cmykK: fila.cmykKCongelado,
      rol: fila.rol,
      rolDetalle: fila.rolDetalle,
      orden: fila.orden,
    };
  }
}

export class VersionDisenoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() disenoId: string;
  @ApiProperty() numero: number;
  @ApiProperty({ enum: EstadoDisenoVersion }) estado: EstadoDisenoVersion;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) propuestoEn: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) aprobadoEn: string | null;
  @ApiProperty({ enum: CanalAprobacion, nullable: true }) canalAprobacion: CanalAprobacion | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) rechazadoEn: string | null;
  @ApiProperty({ nullable: true }) motivoRechazo: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) congeladaEn: string | null;
  @ApiProperty({ type: [ColorVersionDisenoRespuesta] }) colores: ColorVersionDisenoRespuesta[];

  static desde(fila: VersionFila): VersionDisenoRespuesta {
    return {
      id: fila.id,
      disenoId: fila.disenoId,
      numero: fila.numero,
      estado: fila.estado,
      creadoEn: aIso(fila.creadoEn)!,
      propuestoEn: aIso(fila.propuestoEn),
      aprobadoEn: aIso(fila.aprobadoEn),
      canalAprobacion: fila.canalAprobacion,
      rechazadoEn: aIso(fila.rechazadoEn),
      motivoRechazo: fila.motivoRechazo,
      congeladaEn: aIso(fila.congeladaEn),
      colores: (fila.colores ?? []).map((color) => ColorVersionDisenoRespuesta.desde(color)),
    };
  }
}

export class DisenoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ enum: TipoJugador }) tipoJugador: TipoJugador;
  @ApiProperty() activo: boolean;
  @ApiProperty({ nullable: true }) versionAprobadaId: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) creadoEn: string;
  @ApiProperty({ type: [ProductoCompatibleDisenoRespuesta] }) productosCompatibles: ProductoCompatibleDisenoRespuesta[];
  @ApiProperty({ type: ConfiguracionDisenoRespuesta, nullable: true }) configuracion: ConfiguracionDisenoRespuesta | null;
  @ApiProperty({ type: [VersionDisenoRespuesta] }) versiones: VersionDisenoRespuesta[];

  static desde(fila: DisenoFila): DisenoRespuesta {
    return {
      id: fila.id,
      pedidoId: fila.pedidoId,
      nombre: fila.nombre,
      tipoJugador: fila.tipoJugador,
      activo: fila.activo,
      versionAprobadaId: fila.versionAprobadaId,
      creadoEn: aIso(fila.creadoEn)!,
      productosCompatibles: (fila.productosPermitidos ?? []).map((producto) => ProductoCompatibleDisenoRespuesta.desde(producto)),
      configuracion: fila.configuracion ? ConfiguracionDisenoRespuesta.desde(fila.configuracion) : null,
      versiones: (fila.versiones ?? []).map((version) => VersionDisenoRespuesta.desde(version)),
    };
  }
}

export class ColorPedidoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ nullable: true }) codigoHex: string | null;
  @ApiProperty({ nullable: true }) referenciaFisica: string | null;
  @ApiProperty({ nullable: true }) cmykC: number | null;
  @ApiProperty({ nullable: true }) cmykM: number | null;
  @ApiProperty({ nullable: true }) cmykY: number | null;
  @ApiProperty({ nullable: true }) cmykK: number | null;

  static desde(fila: ColorPedidoFila): ColorPedidoRespuesta {
    return { ...fila };
  }
}

export class EnlaceImagenDisenoRespuesta {
  @ApiProperty({ format: 'uri' }) url: string;
  @ApiProperty({ example: 300 }) expiraEnSegundos: number;

  static desde(fila: { url: string; expiraEnSegundos: number }): EnlaceImagenDisenoRespuesta {
    return { url: fila.url, expiraEnSegundos: fila.expiraEnSegundos };
  }
}

export class EliminacionColorVersionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;

  static desde(fila: { id: string; eliminado: boolean }): EliminacionColorVersionRespuesta { return { ...fila }; }
}

export class FaltanteCierreDisenoRespuesta {
  @ApiProperty() disenoId: string;
  @ApiProperty() motivo: string;
}

export class DiagnosticoCierreDisenoRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty() aptoParaCierre: boolean;
  @ApiProperty({ type: [FaltanteCierreDisenoRespuesta] }) faltantes: FaltanteCierreDisenoRespuesta[];

  static desde(fila: DiagnosticoCierreDisenoRespuesta): DiagnosticoCierreDisenoRespuesta {
    return { pedidoId: fila.pedidoId, aptoParaCierre: fila.aptoParaCierre, faltantes: fila.faltantes.map((item) => ({ ...item })) };
  }
}
