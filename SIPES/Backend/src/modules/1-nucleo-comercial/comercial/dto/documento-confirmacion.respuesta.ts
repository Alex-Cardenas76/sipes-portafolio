import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CanalAceptacion, EstadoProforma, TipoItemProforma, TipoRegalo } from '@prisma/client';
import { aIso } from '../../../../core/dto/respuestas-comunes';
import { ContenidoConfirmacion } from '../documento-confirmacion';
import { DesgloseItemRespuesta } from './comercial.respuesta';
import { CantidadesPedidoRespuesta } from '../../../2-operacion-prendas/prendas/dto/prenda.respuesta';
import { ClienteDocumentoRespuesta } from './documento-proforma.respuesta';

export class DetalleCantidadRespuesta {
  @ApiProperty({ example: 'Camiseta + short de arquero manga corta' }) descripcion: string;
  @ApiProperty({ example: 1 }) cantidad: number;
}

export class CantidadConfirmacionRespuesta {
  @ApiProperty({ example: '23 x Camiseta + short + 1 x Camiseta + short de arquero manga corta' }) texto: string;
  @ApiProperty({ type: [DetalleCantidadRespuesta] }) detalle: DetalleCantidadRespuesta[];
  @ApiProperty({
    type: CantidadesPedidoRespuesta,
    nullable: true,
    description: 'Contratadas (productos de venta acordados), ventas registradas, regalos y total a preparar; null en documentos congelados antes de existir este campo',
  })
  totales: CantidadesPedidoRespuesta | null;
}

export class LineaConfirmacionRespuesta {
  @ApiProperty({ enum: TipoItemProforma }) tipo: TipoItemProforma;
  @ApiProperty({ example: 'Camiseta + short' }) descripcion: string;
  @ApiProperty({ example: 24 }) cantidad: number;
  @ApiProperty({ example: '45.00' }) precioUnitario: string;
  @ApiProperty({ example: '1080.00' }) subtotal: string;
  @ApiProperty({ type: [DesgloseItemRespuesta] }) desglose: DesgloseItemRespuesta[];
}

export class PreciosConfirmacionRespuesta {
  @ApiProperty({ type: [LineaConfirmacionRespuesta] }) lineas: LineaConfirmacionRespuesta[];
  @ApiProperty({ example: '1415.00' }) total: string;
  @ApiProperty({ example: '50.00' }) porcentajeAdelanto: string;
  @ApiProperty({ example: '707.50' }) inicial: string;
  @ApiProperty({ example: '707.50', description: 'Total menos el adelanto requerido' }) saldo: string;
  @ApiProperty({ nullable: true, example: '500.00', description: 'Pagos recibidos hasta que se emitió el documento, contando los de confirmaciones anteriores; null en documentos anteriores al 2026-11-11' }) pagado: string | null;
  @ApiProperty({ nullable: true, example: '207.50', description: 'Lo que falta del adelanto requerido después de esos pagos' }) adelantoPendiente: string | null;
  @ApiProperty({ nullable: true, example: '915.00', description: 'Lo que falta para cubrir el total después de esos pagos' }) saldoPorPagar: string | null;
  @ApiProperty({ nullable: true, example: '0.00', description: 'Lo pagado por encima del total; Administración lo resuelve a mano' }) excedente: string | null;
}

export class DetallesConfirmacionRespuesta {
  @ApiProperty({ nullable: true, example: 'Win Fresh' }) tela: string | null;
  @ApiProperty({ nullable: true, example: 'Redondo/V' }) cuello: string | null;
  @ApiProperty({ nullable: true, example: 'Varón/Entallado', description: 'Cortes de los grupos; null si el cierre de la Lista no los registró' }) corte: string | null;
  @ApiProperty({ example: 'Diseño según modelo aprobado por Whatsapp' }) diseno: string;
}

export class EntregaConfirmacionRespuesta {
  @ApiPropertyOptional({ type: String }) departamento?: string;
  @ApiPropertyOptional({ type: String }) agenciaDestino?: string;
  @ApiPropertyOptional({ type: String }) referencia?: string;
  @ApiProperty({ nullable: true }) modalidad: string | null;
  @ApiProperty({ nullable: true }) persona: string | null;
  @ApiProperty({ nullable: true }) telefono: string | null;
  @ApiProperty({ nullable: true }) lugar: string | null;
  @ApiProperty({ nullable: true }) provincia: string | null;
  @ApiProperty({ nullable: true }) distrito: string | null;
}

export class FilaNominalRespuesta {
  @ApiPropertyOptional({ type: String }) tallaShort?: string;
  @ApiPropertyOptional({ type: [String] }) detalles?: string[];
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Diseño asociado a la fila dentro de su grupo' }) disenoId?: string | null;
  @ApiProperty({ example: 'M' }) talla: string;
  @ApiProperty({ example: 'WENDY' }) nombre: string;
  @ApiProperty({ example: '10' }) numero: string;
  @ApiProperty({ example: 'CAMISETA (Profesor)' }) prenda: string;
  @ApiProperty({ enum: ['DAMA', 'CABALLERO'], nullable: true }) genero: 'DAMA' | 'CABALLERO' | null;
  @ApiProperty({ nullable: true, example: 'Entallado', description: 'Corte con el que se fabrica la prenda: el de su grupo o, si la prenda tiene una excepción de corte, esa excepción' }) corte: string | null;
  @ApiProperty({ description: 'Verdadero cuando la prenda tiene un corte distinto del de su grupo' }) corteEsExcepcion: boolean;
}

export class BloqueNominalRespuesta {
  @ApiProperty({ nullable: true }) disenoId: string | null;
  @ApiProperty({ example: 'Diseño 1' }) disenoNombre: string;
  @ApiProperty({ type: [FilaNominalRespuesta] }) filas: FilaNominalRespuesta[];
}

export class CorteConfirmacionRespuesta {
  @ApiProperty({ example: 'ENTALLADO' }) codigo: string;
  @ApiProperty({ example: 'Entallado' }) etiqueta: string;
}

export class ProductoGrupoRespuesta {
  @ApiProperty({ example: 'CAMISETA' }) codigo: string;
  @ApiProperty({ example: 'Camiseta sola' }) nombre: string;
}

class ConfiguracionDisenoConfirmacionRespuesta {
  @ApiProperty() etiqueta: string;
  @ApiProperty() valor: string;
}

export class DisenoGrupoRespuesta {
  @ApiPropertyOptional({ type: [ConfiguracionDisenoConfirmacionRespuesta] }) configuracion?: ConfiguracionDisenoConfirmacionRespuesta[];
  @ApiProperty() disenoId: string;
  @ApiProperty({ example: 'Diseño mujeres' }) nombre: string;
  @ApiProperty({ nullable: true, description: 'Versión aprobada; con este id se pide el enlace temporal de la imagen en GET /api/disenos/versiones/:id/imagen' }) versionId: string | null;
  @ApiProperty({ nullable: true, example: 2 }) versionNumero: number | null;
}

export class GrupoConfirmacionRespuesta {
  @ApiProperty({ nullable: true }) grupoId: string | null;
  @ApiProperty({ example: 'Mujeres' }) nombre: string;
  @ApiProperty({ type: ProductoGrupoRespuesta }) producto: ProductoGrupoRespuesta;
  @ApiProperty({ type: CorteConfirmacionRespuesta, nullable: true, description: 'null cuando el cierre de la Lista no registró el corte del grupo' }) corte: CorteConfirmacionRespuesta | null;
  @ApiPropertyOptional({ description: "Indica si cada prenda elige su corte" }) cortePorPrenda?: boolean;
  @ApiProperty({ type: [DisenoGrupoRespuesta], description: 'Diseños de las prendas del grupo; normalmente uno' }) disenos: DisenoGrupoRespuesta[];
  @ApiProperty({ type: [FilaNominalRespuesta] }) filas: FilaNominalRespuesta[];
}

export class RegaloConfirmacionRespuesta {
  @ApiProperty({ enum: TipoRegalo }) tipo: TipoRegalo;
  @ApiProperty({ example: 'Cinta de capitán' }) nombre: string;
  @ApiProperty() cantidad: number;
}

export class FirmaConfirmacionRespuesta {
  @ApiProperty({ nullable: true, example: 'Juan Pérez', description: 'Cliente que aceptó; null si la firma fue una captura sin nombre' }) nombre: string | null;
  @ApiProperty({ nullable: true, example: '12345678', description: 'DNI de 8 dígitos; null en las firmas anteriores al 2026-11-10 o por captura' }) dni: string | null;
  @ApiProperty({ type: String, format: 'date-time', description: 'Cuándo se registró la aceptación en el sistema' }) firmadaEn: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Fecha en que el cliente aceptó, que informó Recepción; null en las firmas anteriores al 2026-11-11' }) fechaAceptacion: string | null;
  @ApiProperty({ enum: CanalAceptacion, nullable: true, description: 'Medio por el que el cliente aceptó; null en las firmas anteriores al 2026-11-11' }) canalAceptacion: CanalAceptacion | null;
}

export class DocumentoConfirmacionRespuesta {
  @ApiProperty({ example: 'CONFIRMACIÓN PEDIDO - SAN JOSÉ' }) titulo: string;
  @ApiProperty() codigoPedido: string;
  @ApiProperty({ nullable: true }) nombreProyecto: string | null;
  @ApiProperty() version: number;
  @ApiProperty({ example: '2026-11-07' }) fecha: string;
  @ApiProperty({ nullable: true, example: '2026-12-06' }) fechaEntrega: string | null;
  @ApiProperty({ type: ClienteDocumentoRespuesta }) cliente: ClienteDocumentoRespuesta;
  @ApiProperty({ type: CantidadConfirmacionRespuesta }) cantidad: CantidadConfirmacionRespuesta;
  @ApiProperty({ type: PreciosConfirmacionRespuesta }) precios: PreciosConfirmacionRespuesta;
  @ApiProperty({ type: DetallesConfirmacionRespuesta }) detalles: DetallesConfirmacionRespuesta;
  @ApiProperty({ type: EntregaConfirmacionRespuesta }) entrega: EntregaConfirmacionRespuesta;
  @ApiProperty({ nullable: true }) indicacionesCliente: string | null;
  @ApiProperty({ nullable: true }) observaciones: string | null;
  @ApiProperty({ type: [RegaloConfirmacionRespuesta], description: 'Regalos acordados por tipo y cantidad; vacío si no se acordó ninguno o en documentos congelados antes de existir este campo' }) regalos: RegaloConfirmacionRespuesta[];
  @ApiProperty({ type: [BloqueNominalRespuesta] }) listaNominal: BloqueNominalRespuesta[];
  @ApiProperty({ type: [GrupoConfirmacionRespuesta], description: 'Un bloque por grupo con su corte, su diseño y su lista nominal. Vacío en las confirmaciones congeladas antes de existir este campo' }) grupos: GrupoConfirmacionRespuesta[];
  @ApiProperty({ type: FirmaConfirmacionRespuesta, nullable: true, description: 'Nombre y DNI del cliente que firmó; null mientras no esté firmada. Se lee en vivo, no del documento congelado' }) firma: FirmaConfirmacionRespuesta | null;
  @ApiProperty({ enum: EstadoProforma }) estado: EstadoProforma;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) emitidaEn: string | null;

  static desde(
    contenido: ContenidoConfirmacion,
    estado: EstadoProforma,
    emitidaEn: Date | null,
    firma: { nombre: string | null; dni: string | null; firmadaEn: Date; fechaAceptacion: Date | null; canalAceptacion: CanalAceptacion | null } | null = null,
  ): DocumentoConfirmacionRespuesta {
    return {
      ...contenido,
      cantidad: {
        texto: contenido.cantidad.texto,
        detalle: contenido.cantidad.detalle.map((fila) => ({ ...fila })),
        totales: contenido.cantidad.totales ? { ...contenido.cantidad.totales } : null,
      },
      precios: {
        ...contenido.precios,
        pagado: contenido.precios.pagado ?? null,
        adelantoPendiente: contenido.precios.adelantoPendiente ?? null,
        saldoPorPagar: contenido.precios.saldoPorPagar ?? null,
        excedente: contenido.precios.excedente ?? null,
        lineas: contenido.precios.lineas.map((linea) => ({ ...linea, desglose: linea.desglose.map((parte) => ({ ...parte })) })),
      },
      detalles: { ...contenido.detalles, corte: contenido.detalles.corte ?? null },
      entrega: { ...contenido.entrega },
      regalos: (contenido.regalos ?? []).map((regalo) => ({ ...regalo })),
      listaNominal: contenido.listaNominal.map((bloque) => ({ ...bloque, filas: bloque.filas.map((fila) => ({ ...fila })) })),
      grupos: (contenido.grupos ?? []).map((grupo) => ({
        ...grupo,
        producto: { ...grupo.producto },
        corte: grupo.corte ? { ...grupo.corte } : null,
        cortePorPrenda: grupo.cortePorPrenda,
        disenos: grupo.disenos.map((diseno) => ({ ...diseno })),
        filas: grupo.filas.map((fila) => ({ ...fila })),
      })),
      firma: firma ? { nombre: firma.nombre, dni: firma.dni, firmadaEn: aIso(firma.firmadaEn) as string, fechaAceptacion: aIso(firma.fechaAceptacion), canalAceptacion: firma.canalAceptacion } : null,
      estado,
      emitidaEn: aIso(emitidaEn),
    };
  }
}
