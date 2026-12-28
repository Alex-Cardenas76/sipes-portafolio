import { ApiProperty } from '@nestjs/swagger';
import { TipoRegalo } from '@prisma/client';
import { PrendaEnGrupoRespuesta } from '../../grupos/dto/grupo.respuesta';

type PrendaBaseFila = Parameters<typeof PrendaEnGrupoRespuesta.desde>[0];
type PrendaDetalleFila = PrendaBaseFila & {
  participante: { id: string; nombrePersona: string };
  grupo: { id: string; pedidoId: string; nombre: string; cantidadContratada: number; tipoProductoId: string; tipoProducto: { codigo: string; nombre: string } };
};

export class ParticipanteDePrendaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() nombrePersona: string;
}

export class GrupoDePrendaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty() pedidoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty() cantidadContratada: number;
  @ApiProperty() tipoProductoId: string;
  @ApiProperty() tipoProductoCodigo: string;
  @ApiProperty() tipoProductoNombre: string;
}

export class PrendaDetalleRespuesta extends PrendaEnGrupoRespuesta {
  @ApiProperty({ type: ParticipanteDePrendaRespuesta }) participante: ParticipanteDePrendaRespuesta;
  @ApiProperty({ type: GrupoDePrendaRespuesta }) grupo: GrupoDePrendaRespuesta;

  static desde(fila: PrendaDetalleFila): PrendaDetalleRespuesta {
    return {
      ...PrendaEnGrupoRespuesta.desde(fila),
      participante: { id: fila.participante.id, nombrePersona: fila.participante.nombrePersona },
      grupo: { id: fila.grupo.id, pedidoId: fila.grupo.pedidoId, nombre: fila.grupo.nombre, cantidadContratada: fila.grupo.cantidadContratada, tipoProductoId: fila.grupo.tipoProductoId, tipoProductoCodigo: fila.grupo.tipoProducto.codigo, tipoProductoNombre: fila.grupo.tipoProducto.nombre },
    };
  }
}

export class EliminacionPrendaRespuesta {
  @ApiProperty() id: string;
  @ApiProperty({ example: true }) eliminado: boolean;
  static desde(fila: EliminacionPrendaRespuesta): EliminacionPrendaRespuesta { return { ...fila }; }
}

export class PrendaCreadaMasivamenteRespuesta {
  @ApiProperty() participanteId: string;
  @ApiProperty() prendaId: string;
}

export class CargaMasivaPrendasRespuesta {
  @ApiProperty() grupoId: string;
  @ApiProperty({ type: [PrendaCreadaMasivamenteRespuesta] }) creados: PrendaCreadaMasivamenteRespuesta[];
  static desde(fila: CargaMasivaPrendasRespuesta): CargaMasivaPrendasRespuesta { return { grupoId: fila.grupoId, creados: fila.creados.map((item) => ({ ...item })) }; }
}

export class AlertaCierreListaRespuesta {
  @ApiProperty() codigo: string;
  @ApiProperty() grupoId: string;
  @ApiProperty({ required: false }) participanteId?: string;
  @ApiProperty({ required: false }) prendaId?: string;
}

export class AvisoCierreListaRespuesta {
  @ApiProperty({ example: 'REGALO_PENDIENTE' }) codigo: string;
  @ApiProperty() mensaje: string;
}

export class DiagnosticoCierreListaRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty() pedidoCodigo: string;
  @ApiProperty() aptoParaCierre: boolean;
  @ApiProperty({ type: [AlertaCierreListaRespuesta] }) alertasBloqueantes: AlertaCierreListaRespuesta[];
  @ApiProperty({ type: [AvisoCierreListaRespuesta], description: 'Avisos que no impiden cerrar la Lista' }) avisos: AvisoCierreListaRespuesta[];
  static desde(fila: DiagnosticoCierreListaRespuesta): DiagnosticoCierreListaRespuesta {
    return { ...fila, alertasBloqueantes: fila.alertasBloqueantes.map((item) => ({ ...item })), avisos: fila.avisos.map((item) => ({ ...item })) };
  }
}

export class RegaloAcordadoProduccionRespuesta {
  @ApiProperty({ enum: TipoRegalo }) tipo: TipoRegalo;
  @ApiProperty() cantidad: number;
}

export class ResumenRegaloRespuesta {
  @ApiProperty({ description: 'Prendas de venta registradas: cada una cuenta como un producto' }) productosDeVenta: number;
  @ApiProperty({ description: 'Regalos que admite el pedido: uno por cada 12 productos de venta' }) maximo: number;
  @ApiProperty() totalAcordado: number;
  @ApiProperty({ type: [RegaloAcordadoProduccionRespuesta] }) acordados: RegaloAcordadoProduccionRespuesta[];
  @ApiProperty({ description: 'Prendas de tipo regalo que son camisetas y ya están registradas' }) camisetasRegistradas: number;
}

export class CantidadesPedidoRespuesta {
  @ApiProperty({ description: 'Productos de venta acordados con el cliente, sin sumar los regalos' }) contratadas: number;
  @ApiProperty({ description: 'Prendas de venta registradas en la Lista' }) ventas: number;
  @ApiProperty({ description: 'Prendas de regalo registradas; una cinta o una banderola no son prendas y no entran aquí' }) regalos: number;
  @ApiProperty() muestras: number;
  @ApiProperty({ description: 'Ventas, regalos y muestras: lo que se prepara' }) totalAPreparar: number;
}

export class ResumenProduccionRespuesta {
  @ApiProperty() pedidoId: string;
  @ApiProperty({ enum: ['ACEPTADA', 'EN_CURSO'], description: 'ACEPTADA: sale de la versión de la Lista sobre la que se aceptó la confirmación y no cambia con las prendas vivas. EN_CURSO: aún no hay aceptación y se calcula con las prendas actuales' }) fuente: 'ACEPTADA' | 'EN_CURSO';
  @ApiProperty({ description: 'Todas las prendas a preparar; es igual a cantidades.totalAPreparar' }) totalPrendas: number;
  @ApiProperty({ type: CantidadesPedidoRespuesta }) cantidades: CantidadesPedidoRespuesta;
  @ApiProperty() camisetas: number;
  @ApiProperty() shorts: number;
  @ApiProperty() paresMedias: number;
  @ApiProperty() faldas: number;
  @ApiProperty({ type: ResumenRegaloRespuesta }) regalo: ResumenRegaloRespuesta;
  static desde(fila: ResumenProduccionRespuesta): ResumenProduccionRespuesta { return { ...fila, cantidades: { ...fila.cantidades }, regalo: { ...fila.regalo } }; }
}

export class ValorEfectivoPrendaRespuesta {
  @ApiProperty() atributoId: string;
  @ApiProperty() atributoCodigo: string;
  @ApiProperty() atributoNombre: string;
  @ApiProperty() valorAtributoId: string;
  @ApiProperty() valorCodigo: string;
  @ApiProperty() valorEtiqueta: string;
  @ApiProperty({ enum: ['DISENO', 'GRUPO', 'EXCEPCION', 'PRENDA'] }) fuente: string;
}

export class ValoresEfectivosPrendaRespuesta {
  @ApiProperty() prendaId: string;
  @ApiProperty({ type: [ValorEfectivoPrendaRespuesta] }) valores: ValorEfectivoPrendaRespuesta[];
  static desde(fila: { prendaId: string; valores: Array<{ atributo: { id: string; codigo: string; nombre: string }; valor: { id: string; codigo: string; etiqueta: string }; fuente: string }> }): ValoresEfectivosPrendaRespuesta {
    return { prendaId: fila.prendaId, valores: fila.valores.map((item) => ({ atributoId: item.atributo.id, atributoCodigo: item.atributo.codigo, atributoNombre: item.atributo.nombre, valorAtributoId: item.valor.id, valorCodigo: item.valor.codigo, valorEtiqueta: item.valor.etiqueta, fuente: item.fuente })) };
  }
}
