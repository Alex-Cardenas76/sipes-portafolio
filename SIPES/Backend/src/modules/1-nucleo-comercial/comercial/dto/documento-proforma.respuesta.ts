import { ApiProperty } from '@nestjs/swagger';
import { CanalAprobacion, EstadoProforma, TipoItemProforma } from '@prisma/client';
import { aDinero, aIso } from '../../../../core/dto/respuestas-comunes';
import { ContenidoDocumento } from '../documento-proforma';
import { DesgloseItemRespuesta } from './comercial.respuesta';

export class ClienteDocumentoRespuesta {
  @ApiProperty() nombre: string;
  @ApiProperty({ type: String, nullable: true }) documento: string | null;
}

export class DisenoDocumentoRespuesta {
  @ApiProperty({ example: 'Diseño según modelo aprobado por Whatsapp' }) texto: string;
  @ApiProperty({ enum: CanalAprobacion, nullable: true }) canalAprobacion: CanalAprobacion | null;
}

export class LineaDocumentoRespuesta {
  @ApiProperty({ enum: TipoItemProforma }) tipo: TipoItemProforma;
  @ApiProperty({ example: 'Camisetas' }) descripcion: string;
  @ApiProperty({ example: 18 }) cantidad: number;
  @ApiProperty({ example: '25.00' }) precioUnitario: string;
  @ApiProperty({ example: '450.00' }) subtotal: string;
  @ApiProperty({ type: [DesgloseItemRespuesta], description: 'Vacío si la línea no lleva detalle' }) desglose: DesgloseItemRespuesta[];
}

export class IgvDocumentoRespuesta {
  @ApiProperty({ example: false, description: 'Falso: el documento dice «NO INCLUYE»' }) incluido: boolean;
  @ApiProperty({ example: '18.00' }) porcentaje: string;
}

export class TotalesDocumentoRespuesta {
  @ApiProperty({ example: '675.00' }) subtotal: string;
  @ApiProperty({ type: IgvDocumentoRespuesta }) igv: IgvDocumentoRespuesta;
  @ApiProperty({ example: '675.00', description: 'Igual al subtotal: el IGV no se suma' }) total: string;
}

export class CondicionesDocumentoRespuesta {
  @ApiProperty({ example: '50.00' }) porcentajeAdelanto: string;
  @ApiProperty({ example: '50.00' }) porcentajeSaldo: string;
  @ApiProperty({ example: '337.50' }) montoAdelanto: string;
  @ApiProperty({ example: '337.50' }) montoSaldo: string;
}

export class MetodoPagoDocumentoRespuesta {
  @ApiProperty() titular: string;
  @ApiProperty() numeroCuenta: string;
  @ApiProperty() cci: string;
}

export class EntregaDocumentoRespuesta {
  @ApiProperty({ example: '7 días hábiles' }) tiempo: string;
  @ApiProperty({ example: 'Una vez confirmado el anticipo' }) inicio: string;
}

export class ContactoDocumentoRespuesta {
  @ApiProperty() telefono: string;
  @ApiProperty() instagram: string;
}

export class DocumentoProformaRespuesta {
  @ApiProperty({ nullable: true, example: '05', description: 'Correlativo global; nulo hasta que la proforma se emite' }) numeroCotizacion: string | null;
  @ApiProperty({ nullable: true, example: '06', description: 'Solo en BORRADOR: el número que recibiría la próxima emisión, sin reservarlo. El PDF debe llevarlo y enviarse en emitir como numeroCotizacion' }) numeroCotizacionPropuesto: string | null;
  @ApiProperty({ example: 'SUB-000019' }) codigoPedido: string;
  @ApiProperty() version: number;
  @ApiProperty({ example: '2026-09-11', description: 'Fecha de emisión (zona de Lima); en BORRADOR, la de hoy' }) fecha: string;
  @ApiProperty({ type: ClienteDocumentoRespuesta }) cliente: ClienteDocumentoRespuesta;
  @ApiProperty({ example: 'Diseño y confección de camisetas personalizadas' }) servicio: string;
  @ApiProperty({ type: DisenoDocumentoRespuesta }) diseno: DisenoDocumentoRespuesta;
  @ApiProperty({ type: [LineaDocumentoRespuesta] }) lineas: LineaDocumentoRespuesta[];
  @ApiProperty({ type: TotalesDocumentoRespuesta }) totales: TotalesDocumentoRespuesta;
  @ApiProperty({ type: CondicionesDocumentoRespuesta }) condiciones: CondicionesDocumentoRespuesta;
  @ApiProperty({ type: [MetodoPagoDocumentoRespuesta] }) metodosPago: MetodoPagoDocumentoRespuesta[];
  @ApiProperty({ type: EntregaDocumentoRespuesta }) entrega: EntregaDocumentoRespuesta;
  @ApiProperty({ type: ContactoDocumentoRespuesta }) contacto: ContactoDocumentoRespuesta;
  @ApiProperty({ enum: EstadoProforma }) estado: EstadoProforma;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) emitidaEn: string | null;
  static desde(contenido: ContenidoDocumento, estado: EstadoProforma, emitidaEn: Date | null, numeroCotizacionPropuesto: string | null): DocumentoProformaRespuesta {
    return { ...contenido, numeroCotizacionPropuesto, estado, emitidaEn: aIso(emitidaEn) };
  }
}

type ConfiguracionFila = {
  razonSocial: string;
  numeroCuenta: string;
  cci: string;
  telefono: string;
  instagram: string;
  servicioPorDefecto: string;
  tiempoEntrega: string;
  inicioProyecto: string;
  igvPorcentaje: { toString(): string };
  igvIncluido: boolean;
  actualizadoEn: Date;
};

export class ConfiguracionEmpresaRespuesta {
  @ApiProperty() razonSocial: string;
  @ApiProperty() numeroCuenta: string;
  @ApiProperty() cci: string;
  @ApiProperty() telefono: string;
  @ApiProperty() instagram: string;
  @ApiProperty() servicioPorDefecto: string;
  @ApiProperty() tiempoEntrega: string;
  @ApiProperty() inicioProyecto: string;
  @ApiProperty({ example: '18.00' }) igvPorcentaje: string;
  @ApiProperty() igvIncluido: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) modificadaEn: string;
  static desde(fila: ConfiguracionFila): ConfiguracionEmpresaRespuesta {
    return {
      razonSocial: fila.razonSocial,
      numeroCuenta: fila.numeroCuenta,
      cci: fila.cci,
      telefono: fila.telefono,
      instagram: fila.instagram,
      servicioPorDefecto: fila.servicioPorDefecto,
      tiempoEntrega: fila.tiempoEntrega,
      inicioProyecto: fila.inicioProyecto,
      igvPorcentaje: aDinero(fila.igvPorcentaje),
      igvIncluido: fila.igvIncluido,
      modificadaEn: aIso(fila.actualizadoEn)!,
    };
  }
}
