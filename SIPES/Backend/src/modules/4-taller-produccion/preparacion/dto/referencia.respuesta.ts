import { ApiProperty } from '@nestjs/swagger';
import { FilaReferencia } from '../lista-referencia';
import { ReferenciaCierrePreparacionRespuesta } from './preparacion.respuesta';

export class FilaReferenciaRespuesta {
  @ApiProperty({ nullable: true }) grupoNombre: string | null;
  @ApiProperty({ nullable: true }) participanteNombre: string | null;
  @ApiProperty({ nullable: true }) productoNombre: string | null;
  @ApiProperty({ nullable: true }) disenoNombre: string | null;
  @ApiProperty({ nullable: true, example: 'M' }) tallaEtiqueta: string | null;
  @ApiProperty({ nullable: true, example: 'S', description: 'Talla del short; solo en los productos que lo incluyen' }) tallaShortEtiqueta: string | null;
  @ApiProperty({ nullable: true, example: '10' }) numero: string | null;
  @ApiProperty({ nullable: true, example: 'PEREZ' }) nombreEnPrenda: string | null;
  @ApiProperty({ nullable: true, example: 'HOMBRE', description: 'Valor guardado en la Lista: HOMBRE, MUJER, NINO o NINA' }) genero: string | null;
  @ApiProperty() esArquero: boolean;
  @ApiProperty({ nullable: true, example: 'VENTA', description: 'VENTA, OBSEQUIO (regalo) o MUESTRA' }) tipoPrenda: string | null;
  @ApiProperty({ type: String, nullable: true }) tela: string | null;
  @ApiProperty() telaEsExcepcion: boolean;
  @ApiProperty({ type: String, nullable: true }) telaShort: string | null;
  @ApiProperty() telaShortEsExcepcion: boolean;
  @ApiProperty({ nullable: true, example: 'Entallado', description: 'Corte con el que se fabrica la prenda: el de su grupo o su excepción' }) corte: string | null;
  @ApiProperty({ description: 'Verdadero cuando el corte de la prenda es distinto del de su grupo' }) corteEsExcepcion: boolean;
  @ApiProperty({ nullable: true }) observaciones: string | null;

  static desde(fila: FilaReferencia): FilaReferenciaRespuesta {
    return { ...fila };
  }
}

export class ReferenciaPreparacionRespuesta {
  @ApiProperty() preparacionId: string;
  @ApiProperty({ enum: ['ACEPTADA', 'EN_CURSO'], description: 'ACEPTADA: las versiones de la preparación pertenecen a una confirmación con aceptación registrada. EN_CURSO: todavía no se aceptaron' }) fuente: 'ACEPTADA' | 'EN_CURSO';
  @ApiProperty({ type: ReferenciaCierrePreparacionRespuesta }) cierreLista: ReferenciaCierrePreparacionRespuesta;
  @ApiProperty({ type: ReferenciaCierrePreparacionRespuesta }) cierreDiseno: ReferenciaCierrePreparacionRespuesta;
  @ApiProperty({ type: [FilaReferenciaRespuesta], description: 'Una fila por prenda de la versión cerrada de la Lista, ordenada por diseño, talla y nombre' }) filas: FilaReferenciaRespuesta[];

  static desde(fila: { preparacionId: string; fuente: 'ACEPTADA' | 'EN_CURSO'; cierreLista: { id: string; numero: number }; cierreDiseno: { id: string; numero: number }; filas: FilaReferencia[] }): ReferenciaPreparacionRespuesta {
    return {
      preparacionId: fila.preparacionId,
      fuente: fila.fuente,
      cierreLista: { ...fila.cierreLista },
      cierreDiseno: { ...fila.cierreDiseno },
      filas: fila.filas.map((item) => FilaReferenciaRespuesta.desde(item)),
    };
  }
}
