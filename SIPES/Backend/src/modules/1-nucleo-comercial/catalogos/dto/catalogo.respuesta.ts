import { ApiProperty } from '@nestjs/swagger';
import { Atributo, BaseTarifa, Prisma, Tarifa, TallaCatalogo, TipoProducto, TipoTarifa, UbicacionPersonalizacion, ValorAtributo } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';

type TipoProductoFila = Pick<
  TipoProducto,
  'id' | 'codigo' | 'nombre' | 'orden' | 'activo' | 'cantidadCamisetas' | 'cantidadShorts' | 'cantidadParesMedias' | 'cantidadFaldas'
>;
type TallaFila = Pick<TallaCatalogo, 'id' | 'tipoProductoId' | 'codigo' | 'etiqueta' | 'orden' | 'activo'>;
type ValorAtributoFila = Pick<ValorAtributo, 'id' | 'atributoId' | 'codigo' | 'etiqueta' | 'orden' | 'activo'>;
type AtributoFila = Pick<Atributo, 'id' | 'codigo' | 'nombre' | 'obligatorio' | 'criticoProduccion' | 'orden' | 'activo'> & {
  valores?: ValorAtributoFila[];
};
type UbicacionFila = Pick<UbicacionPersonalizacion, 'id' | 'codigo' | 'nombre' | 'orden' | 'activo'> & {
  productos?: Array<{ tipoProductoId: string }>;
};
type CompatibilidadFila = { ubicacionId: string; tipoProductoId: string };
type TarifaFila = Pick<Tarifa, 'id' | 'tipo' | 'concepto' | 'base' | 'vigenteDesde' | 'vigenteHasta' | 'activo' | 'nota'> & {
  valor: Prisma.Decimal | number | string;
};

export class TipoProductoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'KIT_FUTBOL' }) codigo: string;
  @ApiProperty({ example: 'Kit de fútbol' }) nombre: string;
  @ApiProperty() orden: number;
  @ApiProperty() activo: boolean;
  @ApiProperty() cantidadCamisetas: number;
  @ApiProperty() cantidadShorts: number;
  @ApiProperty() cantidadParesMedias: number;
  @ApiProperty() cantidadFaldas: number;

  static desde(producto: TipoProductoFila): TipoProductoRespuesta {
    return {
      id: producto.id,
      codigo: producto.codigo,
      nombre: producto.nombre,
      orden: producto.orden,
      activo: producto.activo,
      cantidadCamisetas: producto.cantidadCamisetas,
      cantidadShorts: producto.cantidadShorts,
      cantidadParesMedias: producto.cantidadParesMedias,
      cantidadFaldas: producto.cantidadFaldas,
    };
  }
}

export class TallaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty({ example: 'M' }) codigo: string;
  @ApiProperty({ example: 'Mediana' }) etiqueta: string;
  @ApiProperty() orden: number;
  @ApiProperty() activo: boolean;

  static desde(talla: TallaFila): TallaRespuesta {
    return {
      id: talla.id,
      tipoProductoId: talla.tipoProductoId,
      codigo: talla.codigo,
      etiqueta: talla.etiqueta,
      orden: talla.orden,
      activo: talla.activo,
    };
  }
}

export class ValorAtributoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() atributoId: string;
  @ApiProperty({ example: 'DRY_FIT' }) codigo: string;
  @ApiProperty({ example: 'Dry Fit' }) etiqueta: string;
  @ApiProperty() orden: number;
  @ApiProperty() activo: boolean;

  static desde(valor: ValorAtributoFila): ValorAtributoRespuesta {
    return {
      id: valor.id,
      atributoId: valor.atributoId,
      codigo: valor.codigo,
      etiqueta: valor.etiqueta,
      orden: valor.orden,
      activo: valor.activo,
    };
  }
}

export class AtributoRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'TELA' }) codigo: string;
  @ApiProperty({ example: 'Tela' }) nombre: string;
  @ApiProperty() obligatorio: boolean;
  @ApiProperty() criticoProduccion: boolean;
  @ApiProperty() orden: number;
  @ApiProperty() activo: boolean;
  @ApiProperty({ type: [ValorAtributoRespuesta] }) valores: ValorAtributoRespuesta[];

  static desde(atributo: AtributoFila): AtributoRespuesta {
    return {
      id: atributo.id,
      codigo: atributo.codigo,
      nombre: atributo.nombre,
      obligatorio: atributo.obligatorio,
      criticoProduccion: atributo.criticoProduccion,
      orden: atributo.orden,
      activo: atributo.activo,
      valores: (atributo.valores ?? []).map((valor) => ValorAtributoRespuesta.desde(valor)),
    };
  }
}

export class UbicacionRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'MANGA_IZQUIERDA' }) codigo: string;
  @ApiProperty({ example: 'Manga izquierda' }) nombre: string;
  @ApiProperty() orden: number;
  @ApiProperty() activo: boolean;
  @ApiProperty({ type: [String], description: 'Tipos de producto donde la ubicación es compatible' })
  tiposProductoIds: string[];

  static desde(ubicacion: UbicacionFila): UbicacionRespuesta {
    return {
      id: ubicacion.id,
      codigo: ubicacion.codigo,
      nombre: ubicacion.nombre,
      orden: ubicacion.orden,
      activo: ubicacion.activo,
      tiposProductoIds: (ubicacion.productos ?? []).map((relacion) => relacion.tipoProductoId),
    };
  }
}

export class CompatibilidadUbicacionRespuesta {
  @ApiProperty() ubicacionId: string;
  @ApiProperty() tipoProductoId: string;

  static desde(relacion: CompatibilidadFila): CompatibilidadUbicacionRespuesta {
    return { ubicacionId: relacion.ubicacionId, tipoProductoId: relacion.tipoProductoId };
  }
}

export class TarifaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ enum: TipoTarifa }) tipo: TipoTarifa;
  @ApiProperty({ example: 'KIT_FUTBOL' }) concepto: string;
  @ApiProperty({ enum: BaseTarifa, description: 'PRENDA: una vez por conjunto; CAMISETA: una vez por camiseta del producto' }) base: BaseTarifa;
  @ApiProperty({ description: 'Texto decimal con dos posiciones', example: '150.00' }) valor: string;
  @ApiProperty({ type: String, format: 'date-time' }) vigenteDesde: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) vigenteHasta: string | null;
  @ApiProperty() activo: boolean;
  @ApiProperty({ nullable: true }) nota: string | null;

  static desde(tarifa: TarifaFila): TarifaRespuesta {
    return {
      id: tarifa.id,
      tipo: tarifa.tipo,
      concepto: tarifa.concepto,
      base: tarifa.base,
      valor: Number(tarifa.valor).toFixed(2),
      vigenteDesde: aIso(tarifa.vigenteDesde),
      vigenteHasta: aIso(tarifa.vigenteHasta),
      activo: tarifa.activo,
      nota: tarifa.nota,
    };
  }
}
