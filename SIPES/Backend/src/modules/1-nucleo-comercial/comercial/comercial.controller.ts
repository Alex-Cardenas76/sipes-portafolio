import { Body, Controller, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolUsuario } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiExcludeEndpoint, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_COMERCIAL } from '../../../core/decorators/roles.decorator';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { CrearDocumentoDto, EmitirProformaDto, MotivoProformaDto } from './dto/proforma.dto';
import { AnularPagoDto, RegistrarPagoDto } from './dto/pago.dto';
import { PagoService } from './pago.service';
import { DocumentoProformaService } from './documento-proforma.service';
import { ProformaService } from './proforma.service';
import { DocumentoProformaRespuesta } from './dto/documento-proforma.respuesta';
import { EnlaceArchivoComercialRespuesta, PagoConResumenRespuesta, PagoRespuesta, ProformaRespuesta, ResumenComercialRespuesta } from './dto/comercial.respuesta';

@ApiTags('Comercial')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_COMERCIAL)
@Controller('api')
export class ComercialController {
  constructor(
    private readonly proformas: ProformaService,
    private readonly pagos: PagoService,
    private readonly documentos: DocumentoProformaService,
  ) {}

  @Get('pedidos/:pedidoId/proformas')
  @ApiOperation({ summary: 'Proformas del pedido, la más reciente primero, con sus ítems' })
  @ApiOkResponse({ type: [ProformaRespuesta] })
  @RespuestasDeError(401, 403)
  async listarProformas(@Param('pedidoId') pedidoId: string) {
    return (await this.proformas.listar(pedidoId)).map((fila) => ProformaRespuesta.desde(fila));
  }

  @Post('pedidos/:pedidoId/proformas')
  @ApiOperation({ summary: 'Generar el borrador de la proforma opcional desde la versión de costos confirmada del pedido' })
  @ApiCreatedResponse({ type: ProformaRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async crearProforma(@Param('pedidoId') pedidoId: string, @Body() dto: CrearDocumentoDto, @ActorAutenticado() actor: ActorCambio) {
    return ProformaRespuesta.desde(await this.proformas.crear(pedidoId, dto, actor));
  }

  @Get('proformas/:id')
  @ApiOperation({ summary: 'Detalle de una proforma' })
  @ApiOkResponse({ type: ProformaRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtenerProforma(@Param('id') id: string) {
    return ProformaRespuesta.desde(await this.proformas.obtener(id));
  }

  @Get('proformas/:id/documento')
  @ApiOperation({ summary: 'Datos del documento de la proforma para dibujar el PDF: los vigentes en BORRADOR y los congelados al emitir' })
  @ApiOkResponse({ type: DocumentoProformaRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async documento(@Param('id') id: string) {
    const { contenido, estado, emitidaEn, numeroCotizacionPropuesto } = await this.documentos.obtener(id);
    return DocumentoProformaRespuesta.desde(contenido, estado, emitidaEn, numeroCotizacionPropuesto);
  }

  @Post('proformas/:id/emitir')
  @ApiOperation({ summary: 'Emitir el borrador de la proforma opcional adjuntando su PDF (campo pdf, solo PDF, 10 MB); asigna el número de cotización, congela el documento y deja la proforma en GENERADA' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['pdf'], properties: { pdf: { type: 'string', format: 'binary', description: 'PDF generado por el frontend; es obligatorio' }, numeroCotizacion: { type: 'integer', minimum: 1, description: 'Número de cotización que lleva el PDF (numeroCotizacionPropuesto); si ya fue tomado, responde 409 con numeroEsperado' } } } })
  @UseInterceptors(FileInterceptor('pdf', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiCreatedResponse({ type: ProformaRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async emitir(@Param('id') id: string, @Body() dto: EmitirProformaDto, @ActorAutenticado() actor: ActorCambio, @UploadedFile() pdf?: Express.Multer.File) {
    return ProformaRespuesta.desde(await this.proformas.emitir(id, actor, pdf, dto.numeroCotizacion));
  }

  @Post('proformas/:id/enviar')
  @ApiOperation({ summary: 'Marcar la proforma GENERADA como ENVIADA al cliente' })
  @ApiCreatedResponse({ type: ProformaRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async enviar(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio) {
    return ProformaRespuesta.desde(await this.proformas.marcarEnviada(id, actor));
  }

  @Post('proformas/:id/firmar')
  @ApiExcludeEndpoint()
  async firmar(@Param('id') id: string) {
    return this.proformas.rechazarFirmaDeProforma(id);
  }

  @Post('proformas/:id/rechazar')
  @ApiOperation({ summary: 'Marcar la proforma ENVIADA como RECHAZADA por el cliente' })
  @ApiCreatedResponse({ type: ProformaRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async rechazar(@Param('id') id: string, @Body() dto: MotivoProformaDto, @ActorAutenticado() actor: ActorCambio) {
    return ProformaRespuesta.desde(await this.proformas.rechazar(id, actor, dto.motivo));
  }

  @Post('proformas/:id/anular')
  @ApiOperation({ summary: 'Anular una proforma en BORRADOR, GENERADA o ENVIADA' })
  @ApiCreatedResponse({ type: ProformaRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async anular(@Param('id') id: string, @Body() dto: MotivoProformaDto, @ActorAutenticado() actor: ActorCambio) {
    return ProformaRespuesta.desde(await this.proformas.anular(id, actor, dto.motivo));
  }

  @Get('proformas/:id/pdf')
  @ApiOperation({ summary: 'Enlace temporal de descarga del PDF emitido o del firmado' })
  @ApiQuery({ name: 'firmada', required: false, description: 'true para el PDF firmado' })
  @ApiOkResponse({ type: EnlaceArchivoComercialRespuesta })
  @RespuestasDeError(401, 403, 404)
  async pdf(@Param('id') id: string, @Query('firmada') firmada?: string) {
    return EnlaceArchivoComercialRespuesta.desde(await this.proformas.enlacePdf(id, firmada === 'true'));
  }

  @Get('pedidos/:pedidoId/comercial')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Resumen comercial: confirmación activa (contra la que se pagan los adelantos), proforma opcional, pagado, saldo, adelanto y cierre de Comercial' })
  @ApiOkResponse({ type: ResumenComercialRespuesta })
  @RespuestasDeError(401, 403, 404)
  async resumen(@Param('pedidoId') pedidoId: string, @Req() req: { user: { rol: RolUsuario } }) {
    return ResumenComercialRespuesta.desde(await this.pagos.resumen(pedidoId, req.user.rol === RolUsuario.DESPACHO));
  }

  @Get('pedidos/:pedidoId/pagos')
  @ApiOperation({ summary: 'Pagos del pedido en orden cronológico' })
  @ApiOkResponse({ type: [PagoRespuesta] })
  @RespuestasDeError(401, 403, 404)
  async listarPagos(@Param('pedidoId') pedidoId: string) {
    return (await this.pagos.listar(pedidoId)).map((fila) => PagoRespuesta.desde(fila));
  }

  @Post('pedidos/:pedidoId/pagos')
  @Roles(...ROLES_COMERCIAL, RolUsuario.DESPACHO)
  @ApiOperation({ summary: 'Registrar un pago contra la confirmación firmada; el comprobante (campo comprobante) es opcional' })
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('comprobante', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiCreatedResponse({ type: PagoConResumenRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async registrarPago(
    @Param('pedidoId') pedidoId: string,
    @Body() dto: RegistrarPagoDto,
    @UploadedFile() comprobante: Express.Multer.File | undefined,
    @ActorAutenticado() actor: ActorCambio,
    @Req() req: { user: { rol: RolUsuario } },
  ) {
    return PagoConResumenRespuesta.desde(await this.pagos.registrar(pedidoId, dto, comprobante, actor, req.user.rol === RolUsuario.DESPACHO));
  }

  @Post('pedidos/:pedidoId/pagos/:id/anular')
  @ApiOperation({ summary: 'Anular un pago con una contrapartida negativa y un motivo escrito; el pago original no se modifica' })
  @ApiCreatedResponse({ type: PagoConResumenRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async anularPago(
    @Param('pedidoId') pedidoId: string,
    @Param('id') id: string,
    @Body() dto: AnularPagoDto,
    @ActorAutenticado() actor: ActorCambio,
  ) {
    return PagoConResumenRespuesta.desde(await this.pagos.anular(pedidoId, id, dto, actor));
  }

  @Get('pedidos/:pedidoId/pagos/:id/comprobante')
  @ApiOperation({ summary: 'Enlace temporal de descarga del comprobante de un pago' })
  @ApiOkResponse({ type: EnlaceArchivoComercialRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async comprobante(@Param('pedidoId') pedidoId: string, @Param('id') id: string) {
    return EnlaceArchivoComercialRespuesta.desde(await this.pagos.enlaceComprobante(pedidoId, id));
  }
}
