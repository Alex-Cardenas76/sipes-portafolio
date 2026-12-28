import { Body, Controller, Get, Param, Post, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { TipoDocumentoComercial } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../../../core/guards/roles.guard';
import { Roles, ROLES_COMERCIAL } from '../../../core/decorators/roles.decorator';
import { ActorAutenticado } from '../../../core/decorators/actor.decorator';
import { RespuestasDeError } from '../../../core/decorators/respuestas-error.decorator';
import { ActorCambio } from '../../5-auditoria/auditoria/auditoria.service';
import { ConfirmacionService } from './confirmacion.service';
import { ProformaService } from './proforma.service';
import { FirmarConfirmacionDto } from './dto/confirmacion.dto';
import { CrearDocumentoDto, MotivoProformaDto } from './dto/proforma.dto';
import { ConfirmacionPedidoRespuesta, EnlaceArchivoComercialRespuesta } from './dto/comercial.respuesta';
import { DocumentoConfirmacionRespuesta } from './dto/documento-confirmacion.respuesta';

const CONFIRMACION = TipoDocumentoComercial.CONFIRMACION;
const LIMITE_ARCHIVO = { fileSize: 10 * 1024 * 1024 };

@ApiTags('Comercial')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(...ROLES_COMERCIAL)
@Controller('api')
export class ConfirmacionController {
  constructor(
    private readonly proformas: ProformaService,
    private readonly confirmaciones: ConfirmacionService,
  ) {}

  @Get('pedidos/:pedidoId/confirmaciones')
  @ApiOperation({ summary: 'Confirmaciones del pedido, la más reciente primero, con sus ítems' })
  @ApiOkResponse({ type: [ConfirmacionPedidoRespuesta] })
  @RespuestasDeError(401, 403)
  async listar(@Param('pedidoId') pedidoId: string) {
    return (await this.proformas.listar(pedidoId, CONFIRMACION)).map((fila) => ConfirmacionPedidoRespuesta.desde(fila));
  }

  @Post('pedidos/:pedidoId/confirmaciones')
  @ApiOperation({ summary: 'Generar el borrador de la confirmación desde la versión de costos confirmada del pedido' })
  @ApiCreatedResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async crear(@Param('pedidoId') pedidoId: string, @Body() dto: CrearDocumentoDto, @ActorAutenticado() actor: ActorCambio) {
    return ConfirmacionPedidoRespuesta.desde(await this.proformas.crear(pedidoId, dto, actor, CONFIRMACION));
  }

  @Get('confirmaciones/:id')
  @ApiOperation({ summary: 'Detalle de una confirmación' })
  @ApiOkResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(401, 403, 404)
  async obtener(@Param('id') id: string) {
    return ConfirmacionPedidoRespuesta.desde(await this.proformas.obtener(id, CONFIRMACION));
  }

  @Get('confirmaciones/:id/documento')
  @ApiOperation({ summary: 'Datos del documento de la confirmación para dibujar el PDF: los vigentes en BORRADOR y los congelados al emitir' })
  @ApiOkResponse({ type: DocumentoConfirmacionRespuesta })
  @RespuestasDeError(401, 403, 404)
  async documento(@Param('id') id: string) {
    const { contenido, estado, emitidaEn, firma } = await this.confirmaciones.documento(id);
    return DocumentoConfirmacionRespuesta.desde(contenido, estado, emitidaEn, firma);
  }

  @Post('confirmaciones/:id/emitir')
  @ApiOperation({ summary: 'Emitir el borrador adjuntando su PDF (campo pdf, solo PDF, 10 MB); congela el documento y deja la confirmación en GENERADA. No exige datos de entrega' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['pdf'], properties: { pdf: { type: 'string', format: 'binary', description: 'PDF generado por el frontend; es obligatorio' } } } })
  @UseInterceptors(FileInterceptor('pdf', { limits: LIMITE_ARCHIVO }))
  @ApiCreatedResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async emitir(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio, @UploadedFile() pdf?: Express.Multer.File) {
    return ConfirmacionPedidoRespuesta.desde(await this.proformas.emitir(id, actor, pdf, undefined, CONFIRMACION));
  }

  @Post('confirmaciones/:id/firmar')
  @ApiOperation({
    summary:
      'Registrar la aceptación del cliente: nombre y DNI de 8 dígitos, la fecha en que aceptó y el canal (WhatsApp, llamada, presencial u otro); la captura (campo archivo) es opcional y el teléfono también. Solo Recepción y Administrador',
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('archivo', { limits: LIMITE_ARCHIVO }))
  @ApiCreatedResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async firmar(
    @Param('id') id: string,
    @Body() dto: FirmarConfirmacionDto,
    @ActorAutenticado() actor: ActorCambio,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return ConfirmacionPedidoRespuesta.desde(await this.confirmaciones.firmar(id, dto, archivo, actor));
  }

  @Post('confirmaciones/:id/pdf-firmado')
  @ApiOperation({
    summary:
      'Subir el PDF de una confirmación firmada con nombre y DNI, generado por el frontend con los datos de la firma (campo pdf, solo PDF, 10 MB). Se admite una sola vez; se descarga con GET /api/confirmaciones/:id/pdf?firmada=true. Solo Recepción y Administrador',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['pdf'], properties: { pdf: { type: 'string', format: 'binary', description: 'PDF con el nombre y el DNI del cliente' } } } })
  @UseInterceptors(FileInterceptor('pdf', { limits: LIMITE_ARCHIVO }))
  @ApiCreatedResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(400, 401, 403, 404, 409)
  async pdfFirmado(@Param('id') id: string, @ActorAutenticado() actor: ActorCambio, @UploadedFile() pdf?: Express.Multer.File) {
    return ConfirmacionPedidoRespuesta.desde(await this.confirmaciones.subirPdfFirmado(id, pdf, actor));
  }

  @Post('confirmaciones/:id/rechazar')
  @ApiOperation({ summary: 'Marcar la confirmación GENERADA o ENVIADA como RECHAZADA por el cliente' })
  @ApiCreatedResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async rechazar(@Param('id') id: string, @Body() dto: MotivoProformaDto, @ActorAutenticado() actor: ActorCambio) {
    return ConfirmacionPedidoRespuesta.desde(await this.proformas.rechazar(id, actor, dto.motivo, CONFIRMACION));
  }

  @Post('confirmaciones/:id/anular')
  @ApiOperation({ summary: 'Anular una confirmación en BORRADOR, GENERADA o ENVIADA' })
  @ApiCreatedResponse({ type: ConfirmacionPedidoRespuesta })
  @RespuestasDeError(401, 403, 404, 409)
  async anular(@Param('id') id: string, @Body() dto: MotivoProformaDto, @ActorAutenticado() actor: ActorCambio) {
    return ConfirmacionPedidoRespuesta.desde(await this.proformas.anular(id, actor, dto.motivo, CONFIRMACION));
  }

  @Get('confirmaciones/:id/pdf')
  @ApiOperation({ summary: 'Enlace temporal de descarga del PDF emitido o de la captura de la firma' })
  @ApiQuery({ name: 'firmada', required: false, description: 'true para la captura de la firma' })
  @ApiOkResponse({ type: EnlaceArchivoComercialRespuesta })
  @RespuestasDeError(401, 403, 404)
  async pdf(@Param('id') id: string, @Query('firmada') firmada?: string) {
    return EnlaceArchivoComercialRespuesta.desde(await this.proformas.enlacePdf(id, firmada === 'true', CONFIRMACION));
  }
}
